import React, { useEffect, useState } from 'react'

const API = {
  health: () => fetch('/api/health').then(r => r.json()),
  upload: async (file) => {
    const fd = new FormData()
    fd.append('file', file)
    const res = await fetch('/api/upload', { method: 'POST', body: fd })
    return res.json()
  },
  tabs: () => fetch('/api/tabs').then(r => r.json()),
  deleteTab: (title) => fetch(`/api/tabs/${encodeURIComponent(title)}`, { method: 'DELETE' }).then(r => r.json()),
  search: (tab, id) => fetch(`/api/search?tab=${encodeURIComponent(tab)}&id=${encodeURIComponent(id)}`).then(r => r.json()),
  viewTab: (title) => fetch(`/api/view/${encodeURIComponent(title)}`).then(r => r.json())

}

function Navbar({ active, setActive }) {
  return (
    <div className="sticky top-0 z-10 bg-white border-b">
      <div className="max-w-5xl mx-auto flex items-center justify-between p-4">
        <div className="font-semibold text-lg">CSV → Google Sheet Portal</div>
        <div className="flex gap-2">
          <button onClick={() => setActive('admin')} className={`btn ${active==='admin'?'btn-primary':''}`}>Admin</button>
          <button onClick={() => setActive('user')} className={`btn ${active==='user'?'btn-primary':''}`}>User</button>
        </div>
      </div>
    </div>
  )
}

function AdminPanelWithAuth() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const onLogin = (e) => {
    e.preventDefault();
    // Simple hardcoded credentials for now
    if (username === 'admin' && password === '1234') {
      setLoggedIn(true);
      setError('');
    } else {
      setError('Invalid username or password');
    }
  };

  if (!loggedIn) {
    return (
      <div className="max-w-3xl mx-auto p-6 mt-20 border rounded-xl shadow bg-white">
        <h2 className="text-xl font-semibold mb-4">Admin Login</h2>
        <form onSubmit={onLogin} className="space-y-3">
          <input
            className="border rounded px-3 py-2 w-full"
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
          <input
            type="password"
            className="border rounded px-3 py-2 w-full"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          {error && <div className="text-red-600 text-sm">{error}</div>}
          <button className="btn btn-primary w-full">Login</button>
        </form>
      </div>
    );
  }

  // If logged in, show the existing AdminPanel
  return <AdminPanel />;
}


function AdminPanel() {
  const [file, setFile] = useState(null)
  const [isUploading, setIsUploading] = useState(false)
  const [tabs, setTabs] = useState([])
  const [loadingTabs, setLoadingTabs] = useState(true)
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const [viewData, setViewData] = useState(null); // { header: [], rows: [] }
  const [isViewing, setIsViewing] = useState(false);

  const onView = async (title) => {
    try {
      const res = await API.viewTab(title);
      if (!res.ok) throw new Error(res.error || 'Failed to load tab');
      console.log(res);
      setViewData({ header: res.header, rows: res.rows });
      setIsViewing(true);
    } catch (e) {
      alert(e.message);
    }
  };


  const loadTabs = async () => {
    setLoadingTabs(true)
    setError('')
    try {
      const data = await API.tabs()
      if (!data.ok) throw new Error(data.error || 'Failed to load')
      setTabs(data.tabs || [])
    } catch (e) {
      setError(e.message)
    } finally {
      setLoadingTabs(false)
    }
  }

  useEffect(() => { loadTabs() }, [])

  const onUpload = async (e) => {
    e.preventDefault()
    if (!file) return
    setIsUploading(true)
    setError(''); setMsg('')
    try {
      const res = await API.upload(file)
      if (!res.ok) throw new Error(res.error || 'Upload failed')
      setMsg(`Uploaded to tab "${res.tab}" (${res.rows} rows)`)
      setFile(null)
      await loadTabs()
    } catch (e) {
      setError(e.message)
    } finally {
      setIsUploading(false)
    }
  }

  const onDelete = async (title) => {
    if (!confirm(`Delete tab "${title}"?`)) return
    try {
      const res = await API.deleteTab(title)
      if (!res.ok) throw new Error(res.error || 'Delete failed')
      await loadTabs()
    } catch (e) {
      alert(e.message)
    }
  }

  return (
    <div className="max-w-5xl mx-auto p-4 space-y-6">
      <div className="card">
        <h2 className="text-xl font-semibold mb-3">Upload CSV → New Sheet Tab</h2>
        <form onSubmit={onUpload} className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          <input type="file" accept=".csv,text/csv" onChange={e => setFile(e.target.files?.[0] || null)} className="block w-full sm:w-auto"/>
          <button className="btn btn-primary" disabled={!file || isUploading}>{isUploading?'Uploading...':'Upload'}</button>
        </form>
        <p className="text-sm text-gray-500 mt-2">Tab name will be derived from the filename (e.g., <span className="font-mono">2025-08-13.csv</span> → <span className="font-mono">2025-08-13</span>).</p>
        {msg && <div className="mt-3 text-green-700">{msg}</div>}
        {error && <div className="mt-3 text-red-600">{error}</div>}
      </div>

      <div className="card">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xl font-semibold">Uploaded Files (Tabs)</h2>
          <button className="btn" onClick={loadTabs} disabled={loadingTabs}>{loadingTabs?'Refreshing...':'Refresh'}</button>
        </div>
        {loadingTabs ? (
          <div>Loading...</div>
        ) : tabs.length === 0 ? (
          <div className="text-gray-500">No uploads yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="text-left border-b">
                  <th className="py-2 pr-4">Tab Name</th>
                  {/* <th className="py-2 pr-4">Uploaded At</th> */}
                  <th className="py-2 pr-4">Rows</th>
                  <th className="py-2 pr-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {tabs.map(t => (
                  <tr key={t.tabName} className="border-b">
                    <td className="py-2 pr-4 font-mono">{t.tabName}</td>
                    {/* <td className="py-2 pr-4">{t.uploadedAt ? new Date(t.uploadedAt).toLocaleString() : '-'}</td> */}
                    <td className="py-2 pr-4">{t.rows ?? '-'}</td>
                    <td className="py-2 pr-4">
                    {/* <button className="btn" onClick={() => onView(t.tabName)}>View</button> 
                      <button className="btn" onClick={() => onDelete(t.tabName)}>Delete</button> */}

              <div className="flex gap-2">
                  <button className="btn" onClick={() => onView(t.tabName)}>View</button>
                  <button className="btn" onClick={() => onDelete(t.tabName)}>Delete</button>
                </div>
                
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {isViewing && (
  <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
    <div className="bg-white rounded-lg shadow-lg max-w-5xl w-full max-h-[90vh] overflow-auto p-4">
      <h2 className="text-xl font-semibold mb-3">Preview: {viewData?.tabName}</h2>
      <table className="min-w-full text-sm border">
        <thead>
          <tr>
            {viewData.header.map((h, i) => (
              <th key={i} className="border px-2 py-1">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {viewData.rows.map((row, idx) => (
            <tr key={idx}>
              {Object.values(row).map((cell, i) => (
                <td key={i} className="border px-2 py-1">{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-4 text-right">
        <button className="btn" onClick={() => setIsViewing(false)}>Close</button>
      </div>
    </div>
  </div>
)}

    </div>
  )
}

// function ResultTable({ header, data }) {
//   return (
//     <div className="overflow-x-auto">
//       <table className="min-w-full text-sm">
//         <thead>
//           <tr className="text-left border-b">
//             {header.map((h, i) => <th key={i} className="py-2 pr-4">{h || `col_${i+1}`}</th>)}
//           </tr>
//         </thead>
//         <tbody>
//           <tr className="border-b">
//             {header.map((h, i) => <td key={i} className="py-2 pr-4">{data[h || `col_${i+1}`] ?? ''}</td>)}
//           </tr>
//         </tbody>
//       </table>
//     </div>
//   )
// }

function ResultTable({ header, data }) {
  return (
    <table className="min-w-full text-sm border">
      <thead>
        <tr>
          {header.map((h, i) => (
            <th key={i} className="border px-2 py-1">{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {data.map((row, idx) => (
          <tr key={idx}>
            {header.map((h, i) => (
              <td key={i} className="border px-2 py-1">
                {row[h] || ""}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}


function UserPanel() {
  const [tabs, setTabs] = useState([])
  const [tab, setTab] = useState('')
  const [id, setId] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)

  const loadTabs = async () => {
    const data = await API.tabs()
    if (data.ok) {
      setTabs(data.tabs)
      if (data.tabs.length && !tab) {
        setTab(data.tabs[0].tabName)
      }
    }
  }
  useEffect(() => { loadTabs() }, [])

  const onSearch = async (e) => {
    e.preventDefault()
    if (!tab || !id) return
    setLoading(true); setResult(null)
    const res = await API.search(tab, id)
    setResult(res)
    setLoading(false)
  }

  return (
    <div className="w-[70%] max-w-5xl mx-auto p-4 space-y-6">
      <div className="card">
        <h2 className="text-xl font-semibold mb-3">Find Row by ID</h2>
        <form onSubmit={onSearch} className="flex flex-col gap-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-sm text-gray-600">File / Tab</label>
              <select value={tab} onChange={e => setTab(e.target.value)} className="w-full border rounded-2xl px-3 py-2">
                <option value="" disabled>Select a file</option>
                {tabs.map(t => <option key={t.tabName} value={t.tabName}>{t.tabName}</option>)}
              </select>
            </div>
            <div>
              <label className="text-sm text-gray-600">ID (first column)</label>
              <input value={id} onChange={e => setId(e.target.value)} placeholder="Enter ID" className="w-full border rounded-2xl px-3 py-2" />
            </div>
          </div>
          <div>
            <button className="btn btn-primary" disabled={!tab || !id || loading}>{loading?'Searching...':'Search'}</button>
          </div>
        </form>
      </div>

      {result && (
        <div className="card">
          {!result.ok ? (
            <div className="text-red-600">{result.error || 'Error'}</div>
          ) : !result.found ? (
            <div className="text-gray-600">No row found for that ID.</div>
          ) : (
            <ResultTable header={result.header} data={result.data} />
          )}
        </div>
      )}
    </div>
  )
}

export default function App() {
  const [active, setActive] = useState('admin')
  return (
    <div>
      <Navbar active={active} setActive={setActive} />
      {/* {active === 'admin' ? <AdminPanel /> : <UserPanel />} */}
      {active === 'admin' ? <AdminPanelWithAuth /> : <UserPanel />}

      <footer className="text-center text-xs text-gray-500 py-6">© {new Date().getFullYear()} CSV → Google Sheet Portal</footer>
    </div>
  )
}
