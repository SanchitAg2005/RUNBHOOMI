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
  // Older deployments have a unique index that blocks tied positions. Drop it if it is still there.
  try {
    await mongoose.connection.collection('individualresults').dropIndex('eventId_1_category_1_position_1');
  } catch (err) {
    if (!['IndexNotFound', 'NamespaceNotFound'].includes(err.codeName)) console.warn('Index cleanup failed:', err.message);
  }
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
  teamADetail: String,
  teamBName: String,
  teamBSchool: String,
  scoreB: String,
  teamBDetail: String,
  sportData: mongoose.Schema.Types.Mixed,
  winner: String,
  winnerTeamId: String,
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
  cloudinaryPublicId: String,
  caption: String,
  school: String,
  createdAt: String
});

const SchoolPointsSchema = new mongoose.Schema({
  schoolCode: { type: String, required: true, unique: true },
  inaugurationMarks: { type: Number, default: 0 },
  points: { type: Number, default: 0 }
});

const PlayoffSchema = new mongoose.Schema({
  eventId: { type: String, required: true, unique: true },
  qf: Array,
  sf: Array,
  final: Array
});

const ProfilePhotoSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  name: String,
  role: String,
  imageUrl: String
});

const IndividualResultSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  eventId: { type: String, required: true },
  category: { type: String, default: '' },
  position: { type: Number, required: true, enum: [1, 2, 3] },
  name: { type: String, required: true },
  school: { type: String, required: true },
  enrollment: { type: String, required: true },
  partnerName: { type: String, default: '' },
  partnerEnrollment: { type: String, default: '' },
  performance: { type: String, default: '' }
});
// Not unique: several participants can share a position (tie).
IndividualResultSchema.index({ eventId: 1, category: 1 });

const LoginDetail = mongoose.models.LoginDetail || mongoose.model('LoginDetail', LoginDetailSchema, 'login_details');
const Team = mongoose.models.Team || mongoose.model('Team', TeamSchema);
const Score = mongoose.models.Score || mongoose.model('Score', ScoreSchema);
const EventMeta = mongoose.models.EventMeta || mongoose.model('EventMeta', EventMetaSchema);
const Community = mongoose.models.Community || mongoose.model('Community', CommunitySchema);
const Playoff = mongoose.models.Playoff || mongoose.model('Playoff', PlayoffSchema);
const SchoolPoints = mongoose.models.SchoolPoints || mongoose.model('SchoolPoints', SchoolPointsSchema);
const ProfilePhoto = mongoose.models.ProfilePhoto || mongoose.model('ProfilePhoto', ProfilePhotoSchema);
const IndividualResult = mongoose.models.IndividualResult || mongoose.model('IndividualResult', IndividualResultSchema);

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

function requireAdmin(req, res, next) {
  if (!req.admin || req.admin.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden: Main administrator access required' });
  }
  next();
}

// Admin & Scorekeeper Login (verified against MongoDB login_details or env credentials)
app.post('/api/admin/login', async (req, res) => {
  try {
    await connectDB();
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }
    const cleanEmail = email.trim();

    // Check env-configured scorekeeper credentials first
    if (process.env.CRICKET_SCOREKEEPER_EMAIL && cleanEmail === process.env.CRICKET_SCOREKEEPER_EMAIL.trim() && password === process.env.CRICKET_SCOREKEEPER_PASSWORD) {
      const token = jwt.sign({ email: cleanEmail, role: 'cricket_scorekeeper' }, process.env.JWT_SECRET, { expiresIn: '12h' });
      return res.json({ token, role: 'cricket_scorekeeper' });
    }
    if (process.env.FOOTBALL_SCOREKEEPER_EMAIL && cleanEmail === process.env.FOOTBALL_SCOREKEEPER_EMAIL.trim() && password === process.env.FOOTBALL_SCOREKEEPER_PASSWORD) {
      const token = jwt.sign({ email: cleanEmail, role: 'football_scorekeeper' }, process.env.JWT_SECRET, { expiresIn: '12h' });
      return res.json({ token, role: 'football_scorekeeper' });
    }

    const user = await LoginDetail.findOne({ email: cleanEmail }).lean();
    if (!user || !verifyPassword(password, user)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    const role = user.role || 'admin';
    const token = jwt.sign(
      { email: user.email, role },
      process.env.JWT_SECRET,
      { expiresIn: '12h' }
    );
    return res.json({ token, role });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Login failed' });
  }
});

// Public State
app.get('/api/state', async (req, res) => {
  try {
    await connectDB();
    const [teams, scores, eventMeta, community, playoffs, schoolPoints, individualResults] = await Promise.all([
      Team.find().lean(),
      Score.find().lean(),
      EventMeta.find().lean(),
      Community.find().sort({ _id: -1 }).lean(),
      Playoff.find().lean(),
      SchoolPoints.find().lean(),
      IndividualResult.find().sort({ eventId: 1, category: 1, position: 1 }).lean()
    ]);
    res.json({ teams, scores, eventMeta, community, playoffs, schoolPoints, individualResults });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin: Teams & Players (Main Admin only)
app.post('/api/teams', requireAuth, requireAdmin, async (req, res) => {
  try {
    await connectDB();
    const team = await Team.create(req.body);
    res.status(201).json(team);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/teams/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    await connectDB();
    const team = await Team.findOneAndUpdate({ id: req.params.id }, req.body, { new: true });
    if (!team) return res.status(404).json({ error: 'Team not found' });
    res.json(team);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/teams/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    await connectDB();
    await Team.findOneAndDelete({ id: req.params.id });
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/teams/:id/players', requireAuth, requireAdmin, async (req, res) => {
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

app.put('/api/teams/:id/players/:index', requireAuth, requireAdmin, async (req, res) => {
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

app.delete('/api/teams/:id/players/:index', requireAuth, requireAdmin, async (req, res) => {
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

// Admin & Scorekeeper: Live Scoreboard (supports matchId to sync directly with Playoff match)
app.put('/api/events/:id/score', requireAuth, async (req, res) => {
  try {
    await connectDB();
    const role = req.admin?.role;
    const eventId = req.params.id;
    const { matchId, scoreA, scoreB, teamADetail, teamBDetail, status, note, winner, winnerTeamId } = req.body;

    if (role !== 'admin') {
      if (role === 'cricket_scorekeeper' && !eventId.startsWith('cricket')) {
        return res.status(403).json({ error: 'Forbidden: Cricket scorekeeper can only update Cricket matches' });
      }
      if (role === 'football_scorekeeper' && !eventId.startsWith('football')) {
        return res.status(403).json({ error: 'Forbidden: Football scorekeeper can only update Football matches' });
      }
      if (role !== 'cricket_scorekeeper' && role !== 'football_scorekeeper') {
        return res.status(403).json({ error: 'Forbidden: Insufficient permissions' });
      }
      if (status && status !== 'LIVE') {
        return res.status(403).json({ error: 'Forbidden: Scorekeepers can only update LIVE matches' });
      }
      // Verify the target playoff match is currently LIVE
      if (matchId) {
        const playoffCheck = await Playoff.findOne({ eventId }).lean();
        let foundMatch = null;
        if (playoffCheck) {
          ['qf', 'sf', 'final'].forEach(stage => {
            (playoffCheck[stage] || []).forEach(m => {
              if (m && m.id === matchId) foundMatch = m;
            });
          });
        }
        if (!foundMatch || foundMatch.status !== 'LIVE') {
          return res.status(403).json({ error: 'Forbidden: Scorekeepers cannot edit SCHEDULED or COMPLETED matches' });
        }
      } else {
        return res.status(403).json({ error: 'Forbidden: Valid live matchId required' });
      }
    }

    const score = await Score.findOneAndUpdate(
      { eventId: req.params.id },
      { eventId: req.params.id, ...req.body },
      { upsert: true, new: true }
    );
    if (matchId) {
      const playoff = await Playoff.findOne({ eventId: req.params.id });
      if (playoff) {
        ['qf', 'sf', 'final'].forEach(stage => {
          if (Array.isArray(playoff[stage])) {
            playoff[stage] = playoff[stage].map(m => {
              if (m && m.id === matchId) {
                return {
                  ...m,
                  sc1: scoreA !== undefined ? scoreA : m.sc1,
                  sc2: scoreB !== undefined ? scoreB : m.sc2,
                  detail1: teamADetail !== undefined ? teamADetail : m.detail1,
                  detail2: teamBDetail !== undefined ? teamBDetail : m.detail2,
                  status: status || m.status,
                  note: note !== undefined ? note : m.note,
                  winner: winner !== undefined ? winner : m.winner,
                  winnerTeamId: winnerTeamId !== undefined ? winnerTeamId : m.winnerTeamId
                };
              }
              return m;
            });
          }
        });
        playoff.markModified('qf');
        playoff.markModified('sf');
        playoff.markModified('final');
        await playoff.save();
      }
    }
    res.json(score);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Admin: Venue & Faculty Coordinators (Main Admin only)
app.put('/api/events/:id/meta', requireAuth, requireAdmin, async (req, res) => {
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

// Admin: Playoffs (Main Admin only)
app.put('/api/events/:id/playoffs', requireAuth, requireAdmin, async (req, res) => {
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

// Admin: Profile Photos (6 Dignitaries + Chairperson + Member Secretary)
app.put('/api/profile-photos/:key', requireAuth, async (req, res) => {
  try {
    await connectDB();
    const doc = await ProfilePhoto.findOneAndUpdate(
      { key: req.params.key },
      { key: req.params.key, ...req.body },
      { upsert: true, new: true }
    );
    res.json(doc);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Admin: Individual Event Results (Main Admin only)
const TABLE_TENNIS_EVENTS = ['tennis-boys', 'tennis-girls'];
const TABLE_TENNIS_CATEGORIES = ['Singles', 'Doubles'];
const WEIGHT_CATEGORY_EVENTS = ['power-lifting-boys', 'power-lifting-girls', 'taekwondo-boys', 'taekwondo-girls'];

// Validates a result and returns { data } or { status, error }.
// Ties are allowed; only the same participant twice in one event category is rejected.
async function prepareIndividualResult(body, currentId) {
  const text = v => String(v || '').trim().replace(/\s+/g, ' ');
  const { eventId, position } = body;
  const pos = Number(position);
  const name = text(body.name);
  const school = text(body.school);
  const enrollment = text(body.enrollment);
  let category = text(body.category);

  if (!eventId || ![1, 2, 3].includes(pos) || !name || !school || !enrollment) {
    return { status: 400, error: 'Event, valid position (1-3), name, department, and enrollment number are required.' };
  }
  if (TABLE_TENNIS_EVENTS.includes(eventId) && !TABLE_TENNIS_CATEGORIES.includes(category)) {
    return { status: 400, error: 'Select Singles or Doubles for Table Tennis.' };
  }
  if (WEIGHT_CATEGORY_EVENTS.includes(eventId) && !category) {
    return { status: 400, error: 'Enter the weight category.' };
  }

  const isDoubles = TABLE_TENNIS_EVENTS.includes(eventId) && category === 'Doubles';
  const partnerName = isDoubles ? text(body.partnerName) : '';
  const partnerEnrollment = isDoubles ? text(body.partnerEnrollment) : '';
  if (isDoubles && (!partnerName || !partnerEnrollment)) {
    return { status: 400, error: "Enter the doubles partner's name and enrollment number." };
  }

  const others = await IndividualResult.find(currentId ? { eventId, id: { $ne: currentId } } : { eventId }).lean();

  // Reuse the spelling already saved, so "65 KG" and "65 kg" stay one category
  const sameCategory = others.find(r => (r.category || '').toLowerCase() === category.toLowerCase());
  if (sameCategory) category = sameCategory.category;

  // A repeat means the same name AND enrollment number. Teams (e.g. relay) may share a number.
  const lower = v => String(v || '').toLowerCase();
  const players = r => [[r.name, r.enrollment], [r.partnerName, r.partnerEnrollment]]
    .filter(([n]) => n)
    .map(([n, e]) => `${lower(n)}|${lower(e)}`);
  const entered = players({ name, enrollment, partnerName, partnerEnrollment });
  if (isDoubles && lower(enrollment) === lower(partnerEnrollment)) {
    return { status: 400, error: 'Both doubles players have the same enrollment number.' };
  }
  const repeated = others.find(r => (r.category || '') === category && players(r).some(p => entered.includes(p)));
  if (repeated) {
    return { status: 409, error: `${repeated.name} (${repeated.enrollment}) is already saved at position ${repeated.position} in this category.` };
  }

  return {
    data: {
      eventId, category, position: pos, name, school, enrollment,
      partnerName, partnerEnrollment, performance: text(body.performance)
    }
  };
}

app.post('/api/individual-results', requireAuth, requireAdmin, async (req, res) => {
  try {
    await connectDB();
    const result = await prepareIndividualResult(req.body || {});
    if (result.error) return res.status(result.status).json({ error: result.error });
    const doc = await IndividualResult.create({
      id: `ind-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      ...result.data
    });
    res.status(201).json(doc);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/individual-results/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    await connectDB();
    const result = await prepareIndividualResult(req.body || {}, req.params.id);
    if (result.error) return res.status(result.status).json({ error: result.error });
    const doc = await IndividualResult.findOneAndUpdate({ id: req.params.id }, result.data, { new: true });
    if (!doc) return res.status(404).json({ error: 'Result not found' });
    res.json(doc);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/individual-results/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    await connectDB();
    await IndividualResult.findOneAndDelete({ id: req.params.id });
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Admin: School Points Management (Main Admin only)
app.put('/api/schools/:code/points', requireAuth, requireAdmin, async (req, res) => {
  try {
    await connectDB();
    const update = { schoolCode: req.params.code };
    if (req.body.inaugurationMarks !== undefined) {
      const inaug = Number(req.body.inaugurationMarks);
      if (isNaN(inaug) || inaug < 0) return res.status(400).json({ error: 'Inauguration points must be non-negative' });
      update.inaugurationMarks = inaug;
    }
    if (req.body.points !== undefined) {
      const pts = Number(req.body.points);
      if (isNaN(pts) || pts < 0) return res.status(400).json({ error: 'Event points must be non-negative' });
      update.points = pts;
    }
    const doc = await SchoolPoints.findOneAndUpdate(
      { schoolCode: req.params.code },
      { $set: update },
      { upsert: true, new: true }
    );
    res.json(doc);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Admin: Cloudinary Signed Upload Signature (Main Admin only)
app.post('/api/cloudinary/signature', requireAuth, requireAdmin, (req, res) => {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    return res.status(503).json({ error: 'Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.' });
  }
  const timestamp = Math.round(Date.now() / 1000);
  const folder = 'runbhoomi_community';
  const toSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash('sha1').update(toSign).digest('hex');
  res.json({ timestamp, signature, cloudName, apiKey, folder });
});

// Admin: Community Posts (Main Admin only)
app.post('/api/community', requireAuth, requireAdmin, async (req, res) => {
  try {
    await connectDB();
    const post = await Community.create(req.body);
    res.status(201).json(post);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.put('/api/community/:id', requireAuth, requireAdmin, async (req, res) => {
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

app.delete('/api/community/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    await connectDB();
    const post = await Community.findOneAndDelete({ id: req.params.id });
    if (post && post.cloudinaryPublicId && process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
      const timestamp = Math.round(Date.now() / 1000);
      const toSign = `public_id=${post.cloudinaryPublicId}&timestamp=${timestamp}${process.env.CLOUDINARY_API_SECRET}`;
      const signature = crypto.createHash('sha1').update(toSign).digest('hex');
      const body = new URLSearchParams({
        public_id: post.cloudinaryPublicId,
        api_key: process.env.CLOUDINARY_API_KEY,
        timestamp: String(timestamp),
        signature
      });
      await fetch(`https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/destroy`, {
        method: 'POST',
        body
      }).catch(() => {});
    }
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
