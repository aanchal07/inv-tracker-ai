const express = require('express');
const app = express();
const PORT = 3001; // Using a different port just in case

app.get('/', (req, res) => {
  res.send('Test server is working!');
});

app.listen(PORT, () => {
  console.log(`✅ Test server is running and listening on http://localhost:${PORT}`);
  console.log('If you see this message, Node.js is working correctly.');
  console.log('Press CTRL+C to stop the server.');
});