class ZBXApi {
	status = false;
	/** @type {AbortController|null} */
	#bulkAbort = null;
	/** @type {AbortController|null} */
	#singleAbort = null;

	/**
	 *
	 * @param url
	 * @param apiKey
	 * @param bulkquerymode
	 * @param batchSize
	 */
	constructor(url,apiKey,bulkquerymode="parallel",batchSize=10) {
		this.url = url;
		this.apiKey = apiKey;
		this.bulkquerymode = bulkquerymode;
		this.batchSize = batchSize;
	}

	/**
	 * Abort in-flight bulk (and related) requests.
	 */
	cancel() {
		if (this.#bulkAbort) {
			try { this.#bulkAbort.abort(); } catch (e) {}
		}
		if (this.#singleAbort) {
			try { this.#singleAbort.abort(); } catch (e) {}
		}
	}

	get isBusy() {
		return !!(this.#bulkAbort || this.#singleAbort);
	}

	/**
	 * Classify a JSON-RPC response so empty / bogus "result" values are not treated as success.
	 * @param {*} resp
	 * @param {string} [method]
	 * @returns {{ok: boolean, error?: *, result?: *}}
	 */
	static interpret_response(resp, method = "") {
		if (resp == null)
			return { ok: false, error: "Empty response from Zabbix API" };
		if (typeof resp.error !== "undefined")
			return { ok: false, error: resp.error };
		if (!Object.prototype.hasOwnProperty.call(resp, "result"))
			return { ok: false, error: "Response missing JSON-RPC result" };

		const result = resp.result;
		const isGet = /\.get$/i.test(method);

		if (Array.isArray(result) && result.length === 0) {
			return { ok: false, error: isGet ? "Not found (empty result)" : "Empty result array" };
		}

		if (result && typeof result === "object" && !Array.isArray(result)) {
			const idKeys = Object.keys(result).filter((k) => /ids$/i.test(k));
			if (
				idKeys.length > 0 &&
				idKeys.every((k) => Array.isArray(result[k]) && result[k].length === 0)
			) {
				return { ok: false, error: "Empty id list in result" };
			}
		}

		return { ok: true, result };
	}

	/**
	 *
	 * @param {String} method
	 * @param {Array} reqArr
	 * @param {Function} doneCb
	 * @param {Function} errCb
	 * @param {Function} finalCb
	 * @returns {Promise<void>}
	 */
	async bulk_req(method,reqArr,doneCb,errCb,finalCb) {
		const zbx = this;
		this.cancel();
		this.#bulkAbort = new AbortController();
		const signal = this.#bulkAbort.signal;
		const work = reqArr.slice();

		/**
		 * @param {Array} arr
		 * @param resolve
		 */
		function exec_seq(arr,resolve) {
			if (signal.aborted) {
				resolve();
				return;
			}
			let req = arr.shift();
			if(!req) {
				resolve();
				return;
			}

			zbx.req(method,req.params, false, signal)
				.then((resp)=>{
					if (signal.aborted) return;
					doneCb(resp,req.ctx)
				})
				.catch((err)=>{
					if (err && err.name === "AbortError") {
						errCb({ message: "Cancelled", aborted: true }, req.ctx);
						return;
					}
					errCb(err,req.ctx)
				})
				.finally(()=>{
					finalCb(req.ctx);
					if (signal.aborted) {
						resolve();
						return;
					}
					exec_seq(arr,resolve);
				})
		}

		/**
		 *
		 * @param arr
		 * @param resolve
		 */
		function exec_parallel(arr,resolve) {
			let ps = [];
			arr.forEach(req=>{
				ps.push(zbx.req(method,req.params, false, signal)
					.then((resp)=>{
						if (signal.aborted) return;
						doneCb(resp,req.ctx);
					})
					.catch(err=>{
						if (err && err.name === "AbortError") {
							errCb({ message: "Cancelled", aborted: true }, req.ctx);
							return;
						}
						errCb(err,req.ctx)
					})
					.finally(()=>{
						finalCb(req.ctx);
					}));
			});
			Promise.all(ps).finally(()=>{
				resolve();
			});
		}

		/**
		 *
		 * @param arr
		 * @param resolve
		 */
		function exec_batch(arr,resolve) {
			if (signal.aborted) {
				resolve();
				return;
			}
			if(arr.length===0) {
				resolve();
				return;
			}
			let tmp = arr.splice(0,zbx.batchSize);

			exec_parallel(tmp,()=>{
				if (signal.aborted) {
					resolve();
					return;
				}
				exec_batch(arr,resolve);
			})
		}

		try {
			await new Promise((resolve) => {
				switch (zbx.bulkquerymode) {
					case "parallel":
						exec_parallel(work,resolve);
						break;
					case "seq":
						exec_seq(work,resolve);
						break;
					case "batch":
						exec_batch(work,resolve);
						break;
					default:
						exec_parallel(work,resolve);
				}
			});
		} finally {
			this.#bulkAbort = null;
		}
	}

	async get(resource,params,async=false) {
		try {
			if(async)
				return await this.req(resource+".get",params,async);
			else
				return this.req(resource+".get",params,async);
		}
		catch(e) {
			console.error(e);
			return null;
		}
	}

	async update(resource,params,async=false) {
		if(async)
			return await this.req(resource+".update",params,true);
		else
			return this.req(resource+".update",params,async);
	}

	/**
	 * @param {string} method
	 * @param {object} params
	 * @param {boolean} [async=false]
	 * @param {AbortSignal|null} [signal=null]
	 */
	async req(method,params,async=false, signal=null) {
		
		let execParams = Object.assign({}, params || {});
		Object.keys(execParams).forEach(key=>{
			if(execParams[key]===undefined || execParams[key]===null)
				delete execParams[key];

		});
		// Safety default: unbounded .get can overwhelm large Zabbix deployments.
		// Callers must set an explicit numeric limit to fetch more than 5 rows.
		if(method.match(/get$/i) && typeof execParams.limit === "undefined") {
			execParams.limit = 5;
		}

		const fetchOpts = {
			method: "POST",
			headers: {
				"Content-Type":"application/json",
				"Authorization": "Bearer "+this.apiKey
			},
			body: JSON.stringify({
				jsonrpc: "2.0",
				method: method,
				params: execParams,
				id: 2
			})
		};
		if (signal) fetchOpts.signal = signal;

		const run = async () => {
			const resp = await fetch(this.url, fetchOpts);
			let data;
			try {
				data = await resp.json();
			} catch (e) {
				throw new Error("Invalid JSON from Zabbix API (HTTP " + resp.status + ")");
			}
			if (!resp.ok) {
				const msg = (data && data.error && (data.error.data || data.error.message))
					? (data.error.data || data.error.message)
					: ("HTTP " + resp.status);
				const err = new Error(msg);
				err.response = data;
				err.status = resp.status;
				throw err;
			}
			return data;
		};

		if(async) {
			return await run();
		}
		return run();
	}

	/**
	 * Probe the API and update this.status.
	 * @returns {Promise<boolean>}
	 */
	async validate_connection() {
		try {
			const data = await this.req("host.get", { limit: 1 }, true);
			const verdict = ZBXApi.interpret_response(data, "host.get");
			// Empty host list still means the API accepted the token.
			if (data && typeof data.error !== "undefined") {
				this.status = false;
				return false;
			}
			if (data && Object.prototype.hasOwnProperty.call(data, "result")) {
				this.status = true;
				return true;
			}
			this.status = !!verdict.ok;
			return this.status;
		} catch (e) {
			this.status = false;
			return false;
		}
	}
	
}
