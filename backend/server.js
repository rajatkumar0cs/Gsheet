const express = require("express");
const cors = require("cors");
const multer = require("multer");
const csv = require("csv-parser");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

const sheetsService = require("./services/sheetsService");

const app = express();
const upload = multer({ dest: "uploads/" });

app.use(cors());
app.use(express.json());

// Health
app.get("/api/health", (req, res) => {
  res.json({ ok: true, message: "Backend is healthy" });
});

// Upload CSV -> new tab
async function handleCsvUpload(req, res) {
  try {
    if (!req.file) return res.status(400).json({ ok: false, error: "No file uploaded" });
    const tabName = path.parse(req.file.originalname).name.trim();
    const rows = [];
    let header = null;

    fs.createReadStream(req.file.path)
      .pipe(csv())
      .on("data", (row) => {
        if (!header) header = Object.keys(row);
        rows.push(row);
      })
      .on("end", async () => {
        try {
          const values = [];
          if (header) values.push(header);
          for (const r of rows) {
            values.push(header.map(h => (r[h] ?? "").toString()));
          }
          await sheetsService.createSheetTab(tabName, values);
          fs.unlinkSync(req.file.path);
          res.json({ ok: true, message: "CSV uploaded successfully", tab: tabName, rows: values.length - 1 });
        } catch (e) {
          console.error(e);
          res.status(500).json({ ok: false, error: e.message });
        }
      })
      .on("error", (e) => {
        console.error(e);
        res.status(400).json({ ok: false, error: "Invalid CSV" });
      });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
}

app.post("/upload", upload.single("file"), handleCsvUpload);
app.post("/api/upload", upload.single("file"), handleCsvUpload);

// List tabs
async function handleListTabs(req, res) {
  try {
    const tabs = await sheetsService.listSheetTabs();
    res.json({ ok: true, tabs });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
}
app.get("/files", handleListTabs);
app.get("/api/tabs", handleListTabs);

// Delete tab
async function handleDeleteTab(req, res) {
  try {
    const name = req.params.name;
    await sheetsService.deleteSheetTab(name);
    res.json({ ok: true, message: "Tab deleted" });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
}
app.delete("/files/:name", handleDeleteTab);
app.delete("/api/tabs/:name", handleDeleteTab);

// Search by ID (first column)
async function handleSearch(req, res) {
  try {
    const { tab, id } = req.query;
    if (!tab || !id) return res.status(400).json({ ok: false, error: "tab and id required" });
    const result = await sheetsService.searchById(tab, id);
    res.json(result);
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
}
app.get("/search", handleSearch);
app.get("/api/search", handleSearch);


// View CSV (read Google Sheet tab and return JSON)
async function handleViewCsv(req, res) {
  try {

    // console.log("Inside:", req);
    const tabName = req.params.tabName;
    if (!tabName) return res.status(400).json({ ok: false, error: "Missing tab name" });

    // This assumes you already have a method to get data from Google Sheets
    const sheetData = await sheetsService.getSheetTab(tabName);

    if (!sheetData || sheetData.length === 0) {
      return res.status(404).json({ ok: false, error: "No data found" });
    }

    const [header, ...rows] = sheetData;
    const data = rows.map(row => {
      const obj = {};
      header.forEach((h, i) => {
        obj[h || `col_${i+1}`] = row[i] ?? '';
      });
      return obj;
    });

    res.json({ ok: true, header, rows: data });
  } catch (error) {
    console.error(error);
    res.status(500).json({ ok: false, error: error.message });
  }
}

app.get("/api/view/:tabName", handleViewCsv);


app.use(express.static(path.join(__dirname, "../frontend/build")));

// 2. Handle all other GET requests by returning React index.html
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "../frontend/build", "index.html"));
});



const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Backend running on port ${PORT}`));
