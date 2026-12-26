// Copyright (c) 2026, Avunu LLC and contributors
// For license information, please see license.txt

// Install CarbonDataTable in place of frappe-datatable.
//
// frappe/public/js/frappe/ui/datatable.js, part of the desk bundle, sets two globals:
//
//   1. `frappe.DataTable`: Report View (report_view.js `setup_datatable`), ERPNext
//      (asset.js, ledger_preview, bank reconciliation) and HRMS construct from it.
//   2. `window.DataTable`: query_report.js constructs from it, so reassigning it is
//      enough for every Query Report and every third-party report script.
//
// The report views load later, on demand (report.bundle.js), and leave both alone.
//
// Not reached, deliberately: `frappe/data_import/import_preview.js` and
// `system_console.js` hold module-local imports. They are low-traffic, internal, and
// keep working on stock frappe-datatable; noted in the README.
import CarbonDataTable from "./datatable.ts";

export default function installDataTable(): void {
	if (!window.frappe) return;
	window.DataTable = CarbonDataTable;
	frappe.DataTable = CarbonDataTable;
}
