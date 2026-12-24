export const departmentGuidance = {
  'Sales': 'New purchase interest, pricing, quotations and negotiating a sale. Example: "Please quote the price for two apartments." A request for an issued invoice belongs to Finance.',
  'Finance': 'Invoices, receipts, payment records and accounting for payments already made. Example: "Please send the receipt for yesterday’s payment." Chasing overdue payments belongs to Recovery.',
  'Recovery': 'Outstanding balances, overdue installments and payment reminders or collection. Example: "The installment is overdue; please arrange payment."',
  'Customer Service & Complaints': 'Service problems, complaints and general customer support. Example: "I have complained twice about the broken lift." Specific billing, sales or possession requests belong to their respective departments.',
  'Marketing & Leads': 'Campaigns, advertising, promotions and lead generation or qualification. Example: "Can we run an advertising campaign to generate leads?" A buyer asking for a price belongs to Sales.',
  'File Transfer & Possession': 'Property file ownership transfer, transfer paperwork and handover or possession requests. Example: "How do I transfer my property file and collect possession?"',
} as const;

export const allowedDepartments = Object.keys(departmentGuidance);
