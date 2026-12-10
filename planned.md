Planned features and fixes:
- Operation/method field in PUSH should be contextual, based on selected resource and based on the Zabbix version
  - quick workaround until feature is implemented: replace the HTML select with a smart select which allows the possibility to add new options on the fly
- fix saving active data at all times
- save column width
- add generic REST API import dialog
- add preprocessing steps both for IMPORT and PULL
- fix the problem that the filter disapears when adding new column in a filtered view
- refactor req_template to comply with single responsability principle

Done:
- always validate API connectivity before any request
- add filter based on the last request status
- some requests although failed, are interpreted as success -> investigate / fixed via ZBXApi.interpret_response
- add preview request response for IMPORT and PULL
- add cancel request for running request
