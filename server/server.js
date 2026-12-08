const express = require('express');
const path = require('path');
const app = require('../api/index.js');

app.use(express.static(path.join(__dirname, '..')));
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'admin.html'));
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`RUNBHOOMI running on http://localhost:${PORT}`));
