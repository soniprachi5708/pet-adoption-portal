import { useState, useEffect } from 'react';
import axios from 'axios';
import './App.css';

const API_URL = 'https://pet-adoption-portal-ho51.onrender.com/api';

function App() {
  const [page, setPage] = useState('home');
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user')) || null);
  const [token, setToken] = useState(localStorage.getItem('token') || '');

  const [pets, setPets] = useState([]);
  const [search, setSearch] = useState('');
  const [species, setSpecies] = useState('All');
  const [location, setLocation] = useState('');

  const [selectedPet, setSelectedPet] = useState(null);
  const [adoptForm, setAdoptForm] = useState({ phone: '', message: '' });
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [petForm, setPetForm] = useState({
    name: '', species: 'Dog', breed: '', age: '', location: '', imageUrl: '', description: ''
  });
  const [dashboardData, setDashboardData] = useState({ myRequests: [], incomingRequests: [], myPets: [] });

  const fetchPets = async () => {
    try {
      const res = await axios.get(`${API_URL}/pets`, {
        params: { search, species, location }
      });
      setPets(res.data);
    } catch (err) {
      console.error('Error fetching pets', err);
    }
  };

  useEffect(() => {
    fetchPets();
  }, [search, species, location]);

  const fetchDashboard = async () => {
    if (!token) return;
    try {
      const res = await axios.get(`${API_URL}/adoptions/dashboard`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setDashboardData(res.data);
    } catch (err) {
      console.error('Error loading dashboard', err);
    }
  };

  useEffect(() => {
    if (page === 'dashboard') fetchDashboard();
  }, [page]);

  const handleAuth = async (e, type) => {
    e.preventDefault();
    try {
      const endpoint = type === 'login' ? '/auth/login' : '/auth/register';
      const res = await axios.post(`${API_URL}${endpoint}`, authForm);
      localStorage.setItem('token', res.data.token);
      localStorage.setItem('user', JSON.stringify(res.data.user));
      setToken(res.data.token);
      setUser(res.data.user);
      setAuthForm({ name: '', email: '', password: '' });
      setPage('home');
    } catch (err) {
      alert(err.response?.data?.message || 'Authentication failed');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken('');
    setUser(null);
    setPage('home');
  };

  const handleAddPet = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API_URL}/pets`, petForm, {
        headers: { Authorization: `Bearer ${token}` }
      });
      alert('Pet listed successfully!');
      setPetForm({ name: '', species: 'Dog', breed: '', age: '', location: '', imageUrl: '', description: '' });
      fetchPets();
      setPage('home');
    } catch (err) {
      alert('Error adding pet. Please make sure you are logged in.');
    }
  };

  const handleAdoptSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API_URL}/adoptions`, {
        petId: selectedPet._id,
        ...adoptForm
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      alert('Adoption request sent successfully!');
      setSelectedPet(null);
      setAdoptForm({ phone: '', message: '' });
    } catch (err) {
      alert('Failed to send request');
    }
  };

  const handleStatusUpdate = async (requestId, status) => {
    try {
      await axios.patch(`${API_URL}/adoptions/${requestId}/status`, { status }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchDashboard();
      fetchPets();
    } catch (err) {
      alert('Error updating status');
    }
  };

  return (
    <div>
      <nav className="navbar">
        <h1 onClick={() => setPage('home')}>🐾 PetAdopt Portal</h1>
        <div className="nav-links">
          <button className={page === 'home' ? 'active' : ''} onClick={() => setPage('home')}>Browse Pets</button>
          {user ? (
            <>
              <button className={page === 'addPet' ? 'active' : ''} onClick={() => setPage('addPet')}>+ List a Pet</button>
              <button className={page === 'dashboard' ? 'active' : ''} onClick={() => setPage('dashboard')}>Dashboard ({user.name})</button>
              <button className="btn-logout" onClick={handleLogout}>Logout</button>
            </>
          ) : (
            <>
              <button className={page === 'login' ? 'active' : ''} onClick={() => setPage('login')}>Login</button>
              <button className={page === 'register' ? 'active' : ''} onClick={() => setPage('register')}>Register</button>
            </>
          )}
        </div>
      </nav>

      <div className="container">
        {page === 'home' && (
          <>
            <div className="filter-bar">
              <input
                type="text"
                placeholder="🔍 Search by pet name or breed..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select value={species} onChange={(e) => setSpecies(e.target.value)}>
                <option value="All">All Species</option>
                <option value="Dog">Dog</option>
                <option value="Cat">Cat</option>
                <option value="Bird">Bird</option>
                <option value="Rabbit">Rabbit</option>
              </select>
              <input
                type="text"
                placeholder="📍 Filter by city/location..."
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>

            {pets.length === 0 ? (
              <p style={{ textAlign: 'center', marginTop: '40px', color: '#666' }}>
                No pets found. Login and click "+ List a Pet" to add the first pet!
              </p>
            ) : (
              <div className="pet-grid">
                {pets.map((pet) => (
                  <div className="pet-card" key={pet._id}>
                    <img
                      src={pet.imageUrl || 'https://unsplash.com'}
                      alt={pet.name}
                    />
                    <div className="pet-info">
                      <div className="pet-header">
                        <h3>{pet.name}</h3>
                        <span className={`badge ${pet.status}`}>{pet.status}</span>
                      </div>
                      <p className="pet-meta">
                        {pet.species} • {pet.breed} • {pet.age} • 📍 {pet.location}
                      </p>
                      <p className="pet-desc">{pet.description}</p>
                      <button
                        className="btn-primary"
                        disabled={pet.status === 'Adopted'}
                        onClick={() => {
                          if (!user) return alert('Please login first to adopt a pet!');
                          setSelectedPet(pet);
                        }}
                      >
                        {pet.status === 'Adopted' ? 'Already Adopted' : 'Adopt Me'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {(page === 'login' || page === 'register') && (
          <div className="form-box">
            <h2>{page === 'login' ? 'Welcome Back' : 'Create an Account'}</h2>
            <form onSubmit={(e) => handleAuth(e, page)}>
              {page === 'register' && (
                <div className="form-group">
                  <label>Full Name</label>
                  <input
                    type="text"
                    required
                    value={authForm.name}
                    onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })}
                  />
                </div>
              )}
              <div className="form-group">
                <label>Email</label>
                <input
                  type="email"
                  required
                  value={authForm.email}
                  onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Password</label>
                <input
                  type="password"
                  required
                  value={authForm.password}
                  onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                />
              </div>
              <button type="submit" className="btn-primary">
                {page === 'login' ? 'Login' : 'Register'}
              </button>
            </form>
          </div>
        )}

        {page === 'addPet' && (
          <div className="form-box">
            <h2>List a Pet for Adoption</h2>
            <form onSubmit={handleAddPet}>
              <div className="form-group">
                <label>Pet Name</label>
                <input type="text" required value={petForm.name} onChange={(e) => setPetForm({ ...petForm, name: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Species</label>
                <select value={petForm.species} onChange={(e) => setPetForm({ ...petForm, species: e.target.value })}>
                  <option value="Dog">Dog</option>
                  <option value="Cat">Cat</option>
                  <option value="Bird">Bird</option>
                  <option value="Rabbit">Rabbit</option>
                </select>
              </div>
              <div className="form-group">
                <label>Breed</label>
                <input type="text" placeholder="e.g. Labrador, Persian" required value={petForm.breed} onChange={(e) => setPetForm({ ...petForm, breed: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Age</label>
                <input type="text" placeholder="e.g. 2 years" required value={petForm.age} onChange={(e) => setPetForm({ ...petForm, age: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Location</label>
                <input type="text" placeholder="e.g. Gurugram" required value={petForm.location} onChange={(e) => setPetForm({ ...petForm, location: e.target.value })} />
              </div>
              <div className="form-group">
                <label>Photo URL (Paste an image link)</label>
                <input
                  type="url"
                  placeholder="https://unsplash.com..."
                  required
                  value={petForm.imageUrl}
                  onChange={(e) => setPetForm({ ...petForm, imageUrl: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea rows="3" required value={petForm.description} onChange={(e) => setPetForm({ ...petForm, description: e.target.value })}></textarea>
              </div>
              <button type="submit" className="btn-primary">Submit Pet Listing</button>
            </form>
          </div>
        )}

        {page === 'dashboard' && (
          <div>
            <div className="dashboard-section">
              <h3>📩 Incoming Adoption Requests (For Your Listed Pets)</h3>
              {dashboardData.incomingRequests.length === 0 ? (
                <p>No adoption requests received yet.</p>
              ) : (
                dashboardData.incomingRequests.map((req) => (
                  <div className="request-item" key={req._id}>
                    <div>
                      <p><strong>Pet:</strong> {req.pet?.name} ({req.pet?.breed})</p>
                      <p><strong>Applicant:</strong> {req.applicant?.name} ({req.applicant?.email}) • 📞 {req.phone}</p>
                      <p style={{ fontSize: '13px', color: '#555' }}>"{req.message}"</p>
                    </div>
                    <div className="action-btns">
                      <span className={`badge ${req.status}`}>{req.status}</span>
                      {req.status === 'Pending' && (
                        <>
                          <button className="btn-approve" onClick={() => handleStatusUpdate(req._id, 'Approved')}>Approve</button>
                          <button className="btn-reject" onClick={() => handleStatusUpdate(req._id, 'Rejected')}>Reject</button>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="dashboard-section">
              <h3>🐾 My Sent Adoption Requests</h3>
              {dashboardData.myRequests.length === 0 ? (
                <p>You haven't applied to adopt any pets yet.</p>
              ) : (
                dashboardData.myRequests.map((req) => (
                  <div className="request-item" key={req._id}>
                    <div>
                      <p><strong>{req.pet?.name}</strong> ({req.pet?.species} - {req.pet?.breed})</p>
                      <p style={{ fontSize: '13px', color: '#555' }}>Your Note: "{req.message}"</p>
                    </div>
                    <span className={`badge ${req.status}`}>{req.status}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>

      {selectedPet && (
        <div className="modal-overlay">
          <div className="modal-content">
            <h3 style={{ marginBottom: '10px' }}>Adopt {selectedPet.name}</h3>
            <p style={{ fontSize: '13px', color: '#666', marginBottom: '15px' }}>
              Send your details to the owner to request adoption.
            </p>
            <form onSubmit={handleAdoptSubmit}>
              <div className="form-group">
                <label>Your Phone Number</label>
                <input
                  type="text"
                  required
                  placeholder="+91 9876543210"
                  value={adoptForm.phone}
                  onChange={(e) => setAdoptForm({ ...adoptForm, phone: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label>Why do you want to adopt {selectedPet.name}?</label>
                <textarea
                  rows="3"
                  required
                  placeholder="Tell the owner about your home and experience with pets..."
                  value={adoptForm.message}
                  onChange={(e) => setAdoptForm({ ...adoptForm, message: e.target.value })}
                ></textarea>
              </div>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button type="submit" className="btn-primary">Send Request</button>
                <button
                  type="button"
                  onClick={() => setSelectedPet(null)}
                  style={{ padding: '10px', borderRadius: '6px', border: '1px solid #ccc', cursor: 'pointer' }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;