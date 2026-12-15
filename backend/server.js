const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const User = require('./models/User');
const Pet = require('./models/Pet');
const AdoptionRequest = require('./models/AdoptionRequest');

const app = express();
app.use(cors());
app.use(express.json());

// MongoDB Connection
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB Connected Successfully'))
  .catch((err) => console.error('MongoDB Connection Error:', err));

// Auth Middleware
const authMiddleware = (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ message: 'No token, authorization denied' });
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch (err) {
    res.status(401).json({ message: 'Invalid token' });
  }
};

// 1. Auth Routes
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const existingUser = await User.findOne({ email });
    if (existingUser) return res.status(400).json({ message: 'Email already registered' });

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, password: hashedPassword });
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });

    res.status(201).json({ token, user: { id: user._id, name: user.name, email: user.email } });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user._id, name: user.name, email: user.email } });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// 2. Pet Listing & Real-Time Search/Filter Routes
app.get('/api/pets', async (req, res) => {
  try {
    const { search, species, location } = req.query;
    let query = {};

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { breed: { $regex: search, $options: 'i' } }
      ];
    }
    if (species && species !== 'All') query.species = species;
    if (location) query.location = { $regex: location, $options: 'i' };

    const pets = await Pet.find(query).populate('owner', 'name email').sort({ createdAt: -1 });
    res.json(pets);
  } catch (err) {
    res.status(500).json({ message: 'Error fetching pets' });
  }
});

app.post('/api/pets', authMiddleware, async (req, res) => {
  try {
    const pet = await Pet.create({ ...req.body, owner: req.userId });
    res.status(201).json(pet);
  } catch (err) {
    res.status(500).json({ message: 'Error adding pet' });
  }
});

// 3. Adoption Request & Dashboard Routes
app.post('/api/adoptions', authMiddleware, async (req, res) => {
  try {
    const { petId, phone, message } = req.body;
    const request = await AdoptionRequest.create({
      pet: petId,
      applicant: req.userId,
      phone,
      message
    });
    res.status(201).json(request);
  } catch (err) {
    res.status(500).json({ message: 'Error submitting request' });
  }
});

app.get('/api/adoptions/dashboard', authMiddleware, async (req, res) => {
  try {
    // Requests made by logged-in user
    const myRequests = await AdoptionRequest.find({ applicant: req.userId })
      .populate('pet', 'name species breed imageUrl status')
      .sort({ createdAt: -1 });

    // Pets owned by logged-in user and incoming requests for them
    const myPets = await Pet.find({ owner: req.userId });
    const myPetIds = myPets.map(p => p._id);
    const incomingRequests = await AdoptionRequest.find({ pet: { $in: myPetIds } })
      .populate('pet', 'name breed')
      .populate('applicant', 'name email')
      .sort({ createdAt: -1 });

    res.json({ myRequests, incomingRequests, myPets });
  } catch (err) {
    res.status(500).json({ message: 'Error loading dashboard' });
  }
});

app.patch('/api/adoptions/:id/status', authMiddleware, async (req, res) => {
  try {
    const { status } = req.body; // 'Approved' or 'Rejected'
    const request = await AdoptionRequest.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    if (status === 'Approved' && request) {
      await Pet.findByIdAndUpdate(request.pet, { status: 'Adopted' });
    }
    res.json(request);
  } catch (err) {
    res.status(500).json({ message: 'Error updating status' });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));