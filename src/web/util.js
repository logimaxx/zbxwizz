
Array.prototype.unique = function(){
    return this.filter((value, index, array)=>{
        return array.indexOf(value) === index;
    });
};
function log(...params) {
    if(typeof doLog !== "undefined" && doLog) {
        console.log(new Error().stack.split('\n')[1], ...params)
    }
}

function escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // $& means the whole matched string
}

/**
 * 
 * @param {String} message 
 * @param {Function} callback 
 */
function alert_modal(message,callback=new Function()) {
    let modal = normal_modal({
        body: message,
        buttons: [
            {
                text: "OK",
                action: ()=>{
                    modal.modal("hide");
                    callback()
                },
                class: "primary"
            }
        ]
    })
}

function under_development() {
    dragable_modal({
        title: "Help",
        body: "Under development"
    })
}

/**
 *
 * @param opts
 */
function normal_modal(opts = {}) {
    let $modal = $("#generic_modal").clone().appendTo("body").removeAttr("id")   // clone modal template
        .on("hidden.bs.modal", () => $modal.remove())  // setup cleanup after modal is closed
        .modal();   // open modal
    let header = $modal.find(".modal-header");
    let footer = $modal.find(".modal-footer");

    // set modal title if present
    if (!opts.title) {
        header.remove()
    } else {
        header.empty()
            .append($("<h5 class='modal-title'>").html(opts.title))
            .append('<button type="button" class="close" data-dismiss="modal" aria-label="Close"><span aria-hidden="true">&times;</span></button>');
    }

    // set footer if present
    if (opts.footer) {
        $modal.find(".modal-header").html(opts.footer)
    }

    try {
        if(opts.buttons) {
            footer.empty();
            opts.buttons.forEach(btn=>{
                if(!btn.action || typeof btn.action!=="function")
                    btn.action = new Function();
                let $btn = $("<button>").attr("type","button").addClass("btn btn-sm btn-"+btn.class).text(btn.text).on("click",()=>btn.action($modal)).appendTo(footer);
                if(btn.attrs) {
                    Object.keys(btn.attrs).forEach(attr=>$btn.attr(attr,btn.attrs[attr]));
                }
            });
        }
    }
    catch(e){}
    if(!footer.children().length) footer.remove();

    // set modal content
    $modal.find(".modal-body").empty().append(opts.body ? opts.body : "No content");

    if (opts.size) {
        $modal.find(".modal-dialog").addClass("modal-" + opts.size);
    }

    return $modal;
}
//
//
// function confirm_modal(message,yesCb,noCb=new Function()) {
//     let modal = normal_modal({
//         body: $(message),
//         buttons: [
//             {
//                 text: "Yes",
//                 action: yesCb,
//                 class: "primary"
//             },
//             {
//                 text: "No",
//                 action: noCb,
//                 class: "secondary"
//             }
//         ]
//     })
// }

/**
 *
 * @param message
 * @param callback
 * @param value
 */
function prompt_modal(message,callback,value="") {
    let formid= "a"+generateShortUUID();
    let form = $(`
    <form id="${formid}">
    <div class="form-group">
        <label>${message}</label>
        <input type="text" value="${value}" name="response" class="form-control" required>
    </div>
    </form>
    `).on("submit",(event)=>{
        event.preventDefault();
        callback(event.target.response.value);
        modal.modal("hide");
    });
    const modal = normal_modal({
        body: form,
        buttons: [
            {
                text: "OK",
                action: ()=>{

                    //callback(form[0].response.value)
                },
                attrs:{
                    form:formid,
                    type: "submit"
                },
                class: "primary"
            },
            {
                text: "Cancel",
                action: ()=>{
                    log(modal);
                    modal.modal("hide");
                    callback(null);
                },
                class: "secondary"
            }
        ]
    })
}

function confirm_modal(text,yesCb=new Function(),noCb=new Function()) {
    let modal = normal_modal({
        body: text,
        buttons: [
            {
                text: "Yes",
                action: ()=>{
                    modal.modal("hide");
                    yesCb()
                },
                class: "success"
            },
            {
                text: "No",
                action: ()=>{
                    modal.modal("hide");
                    noCb()
                },
                class: "danger"
            },
        ]
    })
}

/**
 *
 * @param obj
 * @param keyLbl
 * @param valLbl
 * @returns {unknown[]}
 */
function obj2array(obj,keyLbl="key",valLbl="val"){
    return Object.keys(obj)
        .map(key=>{
            let item = {};
            item[keyLbl] = key;
            item[valLbl] = obj[key];
            return item;
        });
}

/**
 *
 * @param {Array} arr
 * @param {String} keyProp
 * @param {String} valProp
 */
function objectsArray2object(arr,keyProp,valProp) {
    return arr.reduce((res,item)=>{
        res[item[keyProp]]=item[valProp];
        return res;
    },{})
}

function array2obj(arr,keyProp,valProp){
    return objectsArray2object(arr,keyProp,valProp);
}

function json(obj,opt1=null,opt2=null) {
    return JSON.stringify(obj,opt1,opt2)
}

function obj(str) {
    return JSON.parse(str);
}

/**
 * Parse a Zabbix-style Unix timestamp to milliseconds since epoch.
 * Accepts seconds, or milliseconds when value > 1e12. Returns null if invalid.
 */
function parseUnixMs(value) {
    if (value == null || value === "") return null;
    let n = typeof value === "number" ? value : Number(String(value).trim());
    if (!Number.isFinite(n) || n <= 0) return null;
    return n > 1e12 ? n : n * 1000;
}

/**
 * Convert a Unix timestamp (seconds or ms) to a locale date/time string.
 * Empty or invalid values become "".
 */
function formatUnix(value) {
    let ms = parseUnixMs(value);
    if (ms == null) return "";
    return new Date(ms).toLocaleString();
}

function dragable_modal(opts) {
    let tpl = `<div class="card draggableModal" style="position: absolute">
            <div class="card-header d-flex align-items-center">
                <div class="flex-grow-1 dgm-modal-title"></div>
                <button type="button" class="dgm-close" title="Close" aria-label="Close" onclick="$(this).closest('.draggableModal').hide()">
                    <i class="fa fa-times"></i>
                </button>
            </div>
            <div class="card-body"></div>
            <div class="card-footer text-right"></div>
        </div>`;
    let modal = $(tpl).appendTo('body').draggable({ handle: ".card-header" }).resizable().css("position","absolute !important");
    modal.find(".dgm-modal-title").html(opts.title);
    modal.find(".card-body").empty().append(opts.body);
    let footer = modal.find(".card-footer").empty();

    if(opts.afterCreate) {
        opts.afterCreate(modal);
    }
    try {
        Object.keys(opts.attrs).forEach(attr=>modal.attr(attr,opts.attrs[attr]));
    }
    catch (e) { }

    try {
        opts.buttons.forEach(btn=>{
            if(!btn.action || typeof btn.action!=="function")
                btn.action = new Function();
            let $btn = $("<button>").addClass("btn btn-sm btn-"+btn.class).text(btn.text).on("click",()=>btn.action(modal)).appendTo(footer);
            if(btn.attrs) {
                Object.keys(btn.attrs).forEach(attr=>$btn.attr(attr,btn.attrs[attr]));
            }
        });
    }
    catch (e) {
        //log(e)
    }

    if(!footer.children().length)
        footer.hide();

    return modal;
}

function generateShortUUID() {
    return Math.random().toString(36).substr(2, 7); // Generates a random string of 9 characters
}

function generateUID() {
    // I generate the UID from two parts here
    // to ensure the random number provide enough bits.
    let firstPart = (Math.random() * 46656) | 0;
    let secondPart = (Math.random() * 46656) | 0;
    firstPart = ("000" + firstPart.toString(36)).slice(-3);
    secondPart = ("000" + secondPart.toString(36)).slice(-3);
    return firstPart + secondPart;
}

async function httpRequest(url, options = {}) {
    try {
        const defaultOptions = {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            }
        };

        // If basic auth credentials are provided, add Authorization header
        if (options.auth) {
            const { username, password } = options.auth;
            const auth = btoa(username + ":" + password);
            defaultOptions.headers['Authorization'] = `Basic ${auth}`;
            // Remove auth from options to avoid sending it in the request body
            delete options.auth;
        }

        const response = await fetch(url, { ...defaultOptions, ...options });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();
        return data;
    } catch (error) {
        console.error('HTTP Request failed:', error);
        throw error;
    }
}

const http = {
    get: (url, options = {}) => httpRequest(url, { ...options, method: 'GET' }),
    
    post: (url, data, options = {}) => httpRequest(url, {
        ...options,
        method: 'POST',
        body: JSON.stringify(data)
    }),
    
    put: (url, data, options = {}) => httpRequest(url, {
        ...options,
        method: 'PUT',
        body: JSON.stringify(data)
    }),
    
    delete: (url, options = {}) => httpRequest(url, { ...options, method: 'DELETE' })
};



function fetch_jsonapi(url, options = {}) {
    function parse_jsonapi(data) {
        if(!data || !data.data) {
            return [];
        }
        const records = data.data.map(item =>({flds:item.attributes})  );
        return {fields:Object.keys(records[0].flds),records: records};
    }
    return http.get(url, options).then(parse_jsonapi);
}
let overlay = (($overlay)=>{
    return {
        el: $overlay,
        _progress: $overlay.find("progress"),
        _progressText: $overlay.find("#progressText"),
        _cancelBtn: $overlay.find("#overlayCancel"),
        _onCancel: null,
        max: 0,
        show: function (text="") {
            this.el.show();
            if(text) this._progressText.text(text);
            return this;
        },
        hide: function () {
            this.el.hide();
            this._progress.hide();
            this._cancelBtn.hide().off("click");
            this._onCancel = null;
            return this;
        },
        set_progress: function(max,val=0, cancelable=false) {
            this._progress.attr("max",max).attr("value",val).show();
            this._progressText.text("0%");
            this.max = max;
            if (cancelable) {
                this._cancelBtn.show().off("click").on("click", () => {
                    if (typeof this._onCancel === "function") this._onCancel();
                });
            } else {
                this._cancelBtn.hide().off("click");
            }
            return this;
        },
        on_cancel: function(fn) {
            this._onCancel = fn;
            return this;
        },
        progress: function(val) {
            this._progress.attr("value",val).text(Math.round(val/this.max*100)+"%");
            this._progressText.text(val + " / " +this.max);
            return this;
        }
    }
})($("#overlay"));