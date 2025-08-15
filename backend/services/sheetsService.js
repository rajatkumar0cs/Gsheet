const { google } = require("googleapis");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

function getSheets() {
  const auth = new google.auth.GoogleAuth({
    keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS || path.join(__dirname, "..", "google-credentials.json"),
    scopes: ["https://www.googleapis.com/auth/spreadsheets"]
  });
  return google.sheets({ version: "v4", auth });
}

const SPREADSHEET_ID = process.env.SPREADSHEET_ID;

async function createSheetTab(title, values) {
  const sheets = getSheets();
  // If sheet exists, delete it first (ensures idempotent upload by name)
  const meta = await sheets.spreadsheets.get({ spreadsheetId: SPREADSHEET_ID });
  const existing = (meta.data.sheets || []).find(s => s.properties.title === title);
  if (existing) {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId: SPREADSHEET_ID,
      requestBody: { requests: [{ deleteSheet: { sheetId: existing.properties.sheetId } }] }
    });
  }
  // Add new sheet
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId: SPREADSHEET_ID,
    requestBody: { requests: [{ addSheet: { properties: { title } } }] }
  });
  // Write values starting A1
  await sheets.spreadsheets.values.update({
    spreadsheetId: SPREADSHEET_ID,
    range: `${title}!A1`,
    valueInputOption: "RAW",
    requestBody: { values }
  });
}

async function listSheetTabs() {
  const sheets = getSheets();
  const meta = await sheets.spreadsheets.get({ spreadsheetId: SPREADSHEET_ID });
  const tabs = [];
  for (const s of meta.data.sheets || []) {
    const title = s.properties.title;
    let rows = 0;
    try {
      const vals = await sheets.spreadsheets.values.get({
        spreadsheetId: SPREADSHEET_ID,
        range: `${title}!A:Z`
      });
      rows = (vals.data.values || []).length - 1;
      if (rows < 0) rows = 0;
    } catch (e) {}
    tabs.push({ tabName: title, uploadedAt: null, rows });
  }
  return tabs;
}

async function deleteSheetTab(title) {
  const sheets = getSheets();
  const meta = await sheets.spreadsheets.get({ spreadsheetId: SPREADSHEET_ID });
  const target = (meta.data.sheets || []).find(s => s.properties.title === title);
  if (!target) throw new Error("Tab not found");
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId: SPREADSHEET_ID,
    requestBody: { requests: [{ deleteSheet: { sheetId: target.properties.sheetId } }] }
  });
}

// async function searchById(title, id) {
//   const sheets = getSheets();
//   const resp = await sheets.spreadsheets.values.get({
//     spreadsheetId: SPREADSHEET_ID,
//     range: `${title}!A:Z`
//   });
//   const values = resp.data.values || [];
//   if (!values.length) return { ok: true, found: false };
//   const header = values[0];
//   let foundRow = null;
//   for (let i = 1; i < values.length; i++) {
//     const row = values[i];
//     if ((row[0] || "").toString().trim() === id.toString().trim()) {
//       foundRow = row;
//       break;
//     }
//   }
//   if (!foundRow) return { ok: true, found: false, header };
//   const dataObj = {};
//   header.forEach((h, idx) => { dataObj[h] = foundRow[idx] || ""; });
//   return { ok: true, found: true, header, data: dataObj };
// }

async function searchById(title, id) {
  const sheets = getSheets();
  const resp = await sheets.spreadsheets.values.get({
    spreadsheetId: SPREADSHEET_ID,
    range: `${title}!A:Z`
  });

  const values = resp.data.values || [];
  if (!values.length) return { ok: true, found: false };

  const header = values[0];
  const matchedRows = [];

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if ((row[0] || "").toString().trim() === id.toString().trim()) {
      const dataObj = {};
      header.forEach((h, idx) => {
        dataObj[h] = row[idx] || "";
      });
      matchedRows.push(dataObj);
    }
  }

  if (matchedRows.length === 0) {
    return { ok: true, found: false, header };
  }

  return { ok: true, found: true, header, data: matchedRows };
}


async function getSheetTab(tabName) {
  const sheets = getSheets(); // create Sheets API instance
  const spreadsheetId = process.env.SPREADSHEET_ID;
  const range = `${tabName}!A:Z`; // Adjust columns as needed
  
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range,
  });

  return res.data.values || [];
}




module.exports = {
  createSheetTab,
  listSheetTabs,
  deleteSheetTab,
  searchById,
  getSheetTab
};
