import { fileURLToPath } from 'node:url'
import { createApp } from './app.js'

const port = process.env.PORT || 3000
createApp(fileURLToPath(new URL('./db.json', import.meta.url))).listen(port, () => console.log(`API on http://localhost:${port}`))
