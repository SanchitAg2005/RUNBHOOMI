require('dotenv').config({ path: require('path').join(__dirname, '..', 'server', '.env') });
require('dotenv').config();

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Cached MongoDB connection for Vercel Serverless
let cachedConn = null;
async function connectDB() {
  if (cachedConn && mongoose.connection.readyState === 1) return cachedConn;
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set');
  cachedConn = await mongoose.connect(process.env.MONGODB_URI);
  return cachedConn;
}

// Schemas
const LoginDetailSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  password: String,
  passwordHash: String,
  role: { type: String, default: 'admin' }
});

const TeamSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  school: String,
  teamName: String,
  eventId: String,
  captain: String,
  contact: String,
  players: [{ name: String, enrollment: String, dept: String }]
});

const ScoreSchema = new mongoose.Schema({
  eventId: { type: String, required: true, unique: true },
  matchTitle: String,
  teamAName: String,
  teamASchool: String,
  scoreA: String,
  teamBName: String,
  teamBSchool: String,
  scoreB: String,
  status: String,
  note: String
});

const EventMetaSchema = new mongoose.Schema({
  eventId: { type: String, required: true, unique: true },
  venue: String,
  maleCoordinator: String,
  maleContact: String,
  femaleCoordinator: String,
  femaleContact: String
});

const CommunitySchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  imageUrl: String,
  caption: String,
  school: String,
  createdAt: String
});

const PlayoffSchema = new mongoose.Schema({
  eventId: { type: String, required: true, unique: true },
  qf: Array,
  sf: Array,
  final: Array
});

const LoginDetail = mongoose.models.LoginDetail || mongoose.model('LoginDetail', LoginDetailSchema, 'login_details');
const Team = mongoose.models.Team || mongoose.model('Team', TeamSchema);
const Score = mongoose.models.Score || mongoose.model('Score', ScoreSchema);
const EventMeta = mongoose.models.EventMeta || mongoose.model('EventMeta', EventMetaSchema);
const Community = mongoose.models.Community || mongoose.model('Community', CommunitySchema);
const Playoff = mongoose.models.Playoff || mongoose.model('Playoff', PlayoffSchema);

function verifyPassword(inputPassword, userDoc) {
  if (userDoc.passwordHash) {
    const [salt, key] = userDoc.passwordHash.split(':');
    const hash = crypto.scryptSync(inputPassword, salt, 64).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(key, 'hex'), Buffer.from(hash, 'hex'));
  }
  if (userDoc.password !== undefined && userDoc.password !== null) {
    return String(inputPassword).trim() === String(userDoc.password).trim();
  }
  return false;
}

function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Missing token' });

  try {
    req.admin = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (err) {
    return res.status(403).json({ error: 'Invalid or expired token' });
  }
}

// Admin Login (verified against MongoDB login_details collection)
app.post('/api/admin/login', async (req, res) => {
  try {
    await connectDB();
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    const user = await LoginDetail.findOne({ email: email.trim() }).lean();
    if (!user || !verifyPassword(password, user)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const token = jwt.sign(
      { email: user.email, role: user.role || 'admin' },
      process.env.JWT_SECRET,
      { expiresIn: '12h' }
    );
    return res.json({ token });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Login failed' });
  }
});

// Public State
app.get('/api/state', async (req, res) => {
  try {
    await connectDB();
    const [teams, scores, eventMeta, community, playoffs] = await Promise.all([
      Team.find().lean(),
      Score.find().lean(),
      EventMeta.find().lean(),
      Community.find().sort({ _id: -1 }).lean(),
      Playoff.find().lean()
    ]);
    res.json({ teams, scores, eventMeta, community, playoffs });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: Teams & Players
app.post('/api/teams', requireAuth, async (req, res) => {
  try {
    await connectDB();
    const team = await Team.create(req.body);
    res.status(201).json(team);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/teams/:id', requireAuth, async (req, res) => {
  try {
    await connectDB();
    const team = await Team.findOneAndUpdate({ id: req.params.id }, req.body, { new: true });
    if (!team) return res.status(404).json({ error: 'Team not found' });
    res.json(team);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/teams/:id', requireAuth, async (req, res) => {
  try {
    await connectDB();
    await Team.findOneAndDelete({ id: req.params.id });
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/teams/:id/players', requireAuth, async (req, res) => {
  try {
    await connectDB();
    const team = await Team.findOneAndUpdate(
      { id: req.params.id },
      { $push: { players: req.body } },
      { new: true }
    );
    if (!team) return res.status(404).json({ error: 'Team not found' });
    res.json(team);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/teams/:id/players/:index', requireAuth, async (req, res) => {
  try {
    await connectDB();
    const team = await Team.findOne({ id: req.params.id });
    if (!team) return res.status(404).json({ error: 'Team not found' });
    const idx = parseInt(req.params.index, 10);
    if (idx < 0 || idx >= team.players.length) return res.status(404).json({ error: 'Player not found' });
    team.players[idx] = { ...team.players[idx].toObject(), ...req.body };
    await team.save();
    res.json(team);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/teams/:id/players/:index', requireAuth, async (req, res) => {
  try {
    await connectDB();
    const team = await Team.findOne({ id: req.params.id });
    if (!team) return res.status(404).json({ error: 'Team not found' });
    const idx = parseInt(req.params.index, 10);
    if (idx < 0 || idx >= team.players.length) return res.status(404).json({ error: 'Player not found' });
    team.players.splice(idx, 1);
    await team.save();
    res.json(team);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Admin: Live Scoreboard
app.put('/api/events/:id/score', requireAuth, async (req, res) => {
  try {
    await connectDB();
    const score = await Score.findOneAndUpdate(
      { eventId: req.params.id },
      { eventId: req.params.id, ...req.body },
      { upsert: true, new: true }
    );
    res.json(score);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Admin: Venue & Faculty Coordinators
app.put('/api/events/:id/meta', requireAuth, async (req, res) => {
  try {
    await connectDB();
    const meta = await EventMeta.findOneAndUpdate(
      { eventId: req.params.id },
      { eventId: req.params.id, ...req.body },
      { upsert: true, new: true }
    );
    res.json(meta);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Admin: Playoffs
app.put('/api/events/:id/playoffs', requireAuth, async (req, res) => {
  try {
    await connectDB();
    const playoff = await Playoff.findOneAndUpdate(
      { eventId: req.params.id },
      { eventId: req.params.id, ...req.body },
      { upsert: true, new: true }
    );
    res.json(playoff);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Public: Instagram Feed
app.get('/api/instagram', async (req, res) => {
  const token = process.env.INSTAGRAM_ACCESS_TOKEN;
  const userId = process.env.INSTAGRAM_USER_ID;
  if (!token || !userId) {
    return res.json({ configured: false, posts: [] });
  }
  try {
    const url = `https://graph.instagram.com/me/media?fields=id,caption,media_url,permalink,timestamp&access_token=${encodeURIComponent(token)}`;
    const response = await fetch(url);
    if (!response.ok) {
      return res.status(response.status).json({ configured: true, posts: [], error: 'Failed to fetch Instagram media' });
    }
    const data = await response.json();
    res.json({ configured: true, posts: Array.isArray(data.data) ? data.data : [] });
  } catch (err) {
    res.status(500).json({ configured: true, posts: [], error: err.message });
  }
});

// Admin: Community Posts
app.post('/api/community', requireAuth, async (req, res) => {
  try {
    await connectDB();
    const post = await Community.create(req.body);
    res.status(201).json(post);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/community/:id', requireAuth, async (req, res) => {
  try {
    await connectDB();
    const post = await Community.findOneAndUpdate(
      { id: req.params.id },
      { caption: req.body.caption },
      { new: true }
    );
    if (!post) return res.status(404).json({ error: 'Post not found' });
    res.json(post);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/community/:id', requireAuth, async (req, res) => {
  try {
    await connectDB();
    await Community.findOneAndDelete({ id: req.params.id });
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Local dev server support
if (require.main === module) {
  app.use(express.static(path.join(__dirname, '..')));
  app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, '..', 'admin.html'));
  });
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => console.log(`RUNBHOOMI running on http://localhost:${PORT}`));
}

module.exports = app;
