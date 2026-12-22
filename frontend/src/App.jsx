import { useEffect, useState } from 'react';
import axios from 'axios';
import './App.css';

const API = 'http://127.0.0.1:5000/api';

const emptyEvent = {
  title: '',
  description: '',
  category: '',
  event_date: '',
  event_time: '',
  venue: '',
  ticket_price: '',
  available_tickets: ''
};

function App() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedEvent, setSelectedEvent] = useState(null);

  // Search and Filter
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');

  // Registration
  const [showRegister, setShowRegister] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [registerMessage, setRegisterMessage] = useState('');
  const [registerError, setRegisterError] = useState('');
  const [registerLoading, setRegisterLoading] = useState(false);

  // Login
  const [showLogin, setShowLogin] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loggedInUser, setLoggedInUser] = useState(null);

  // Booking
  const [ticketQuantity, setTicketQuantity] = useState(1);
  const [bookingMessage, setBookingMessage] = useState('');
  const [bookingError, setBookingError] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);

  // My bookings
  const [myBookings, setMyBookings] = useState([]);
  const [showBookings, setShowBookings] = useState(false);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingsError, setBookingsError] = useState('');

  // Admin
  const [showAdmin, setShowAdmin] = useState(false);
  const [eventForm, setEventForm] = useState(emptyEvent);
  const [editingEventId, setEditingEventId] = useState(null);
  const [adminMessage, setAdminMessage] = useState('');
  const [adminError, setAdminError] = useState('');
  const [adminLoading, setAdminLoading] = useState(false);

  const getToken = () => localStorage.getItem('token');

  // Fetch events
  const fetchEvents = async () => {
    try {
      const response = await axios.get(`${API}/events`);
      setEvents(response.data.data || []);
      setError('');
    } catch (err) {
      console.error('Events Error:', err);
      setError('Unable to load events. Please check your backend.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  // Get event categories
  const categories = [
    'All',
    ...new Set(
      events
        .map((event) => event.category)
        .filter(Boolean)
    )
  ];

  // Search and Filter Events
  const filteredEvents = events.filter((event) => {
    const matchesSearch = String(event.title || '')
      .toLowerCase()
      .includes(searchTerm.toLowerCase());

    const matchesCategory =
      selectedCategory === 'All' ||
      event.category === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  // Registration
  const handleRegister = async (e) => {
    e.preventDefault();
    setRegisterMessage('');
    setRegisterError('');
    setRegisterLoading(true);

    try {
      const response = await axios.post(`${API}/register`, {
        name,
        email,
        password
      });

      setRegisterMessage(response.data.message);
      setName('');
      setEmail('');
      setPassword('');
    } catch (err) {
      setRegisterError(
        err.response?.data?.message || 'Registration failed.'
      );
    } finally {
      setRegisterLoading(false);
    }
  };

  // Login
  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);

    try {
      const response = await axios.post(`${API}/login`, {
        email: loginEmail,
        password: loginPassword
      });

      localStorage.setItem('token', response.data.token);
      setLoggedInUser(response.data.user);

      setLoginEmail('');
      setLoginPassword('');
      setShowLogin(false);
      setShowRegister(false);

      alert('Login successful!');
    } catch (err) {
      setLoginError(
        err.response?.data?.message || 'Login failed.'
      );
    } finally {
      setLoginLoading(false);
    }
  };

  // Logout
  const handleLogout = () => {
    localStorage.removeItem('token');
    setLoggedInUser(null);
    setMyBookings([]);
    setSelectedEvent(null);
    setShowBookings(false);
    setShowAdmin(false);
    setShowLogin(false);
    setShowRegister(false);
    alert('Logged out successfully!');
  };

  // Fetch user's bookings
  const fetchMyBookings = async () => {
    setBookingsLoading(true);
    setBookingsError('');

    try {
      const response = await axios.get(`${API}/bookings`, {
        headers: {
          Authorization: `Bearer ${getToken()}`
        }
      });

      setMyBookings(response.data.data || []);
      setShowBookings(true);
      setShowAdmin(false);
      setSelectedEvent(null);
    } catch (err) {
      setBookingsError(
        err.response?.data?.message || 'Unable to load bookings.'
      );
    } finally {
      setBookingsLoading(false);
    }
  };

  // Book tickets
  const handleBooking = async () => {
    if (!loggedInUser) {
      setBookingError('Please login before booking tickets.');
      setShowLogin(true);
      return;
    }

    const quantity = Number(ticketQuantity);

    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > Number(selectedEvent.available_tickets)
    ) {
      setBookingError('Please enter a valid ticket quantity.');
      return;
    }

    setBookingLoading(true);
    setBookingMessage('');
    setBookingError('');

    try {
      const response = await axios.post(
        `${API}/bookings`,
        {
          event_id: selectedEvent.event_id,
          ticket_quantity: quantity
        },
        {
          headers: {
            Authorization: `Bearer ${getToken()}`
          }
        }
      );

      setBookingMessage(response.data.message);
      setTicketQuantity(1);

      await fetchEvents();

      const updatedEvent = {
        ...selectedEvent,
        available_tickets:
          Number(selectedEvent.available_tickets) - quantity
      };

      setSelectedEvent(updatedEvent);
    } catch (err) {
      setBookingError(
        err.response?.data?.message || 'Booking failed.'
      );
    } finally {
      setBookingLoading(false);
    }
  };

  // Edit event
  const startEditEvent = (event) => {
    setEditingEventId(event.event_id);

    setEventForm({
      title: event.title || '',
      description: event.description || '',
      category: event.category || '',
      event_date: String(event.event_date).substring(0, 10),
      event_time: String(event.event_time).substring(0, 5),
      venue: event.venue || '',
      ticket_price: event.ticket_price,
      available_tickets: event.available_tickets
    });

    setAdminMessage('');
    setAdminError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Add or update event
  const handleEventSubmit = async (e) => {
    e.preventDefault();
    setAdminMessage('');
    setAdminError('');
    setAdminLoading(true);

    try {
      const config = {
        headers: {
          Authorization: `Bearer ${getToken()}`
        }
      };

      if (editingEventId) {
        const response = await axios.put(
          `${API}/admin/events/${editingEventId}`,
          eventForm,
          config
        );

        setAdminMessage(response.data.message);
      } else {
        const response = await axios.post(
          `${API}/admin/events`,
          eventForm,
          config
        );

        setAdminMessage(response.data.message);
      }

      setEventForm(emptyEvent);
      setEditingEventId(null);
      await fetchEvents();
    } catch (err) {
      setAdminError(
        err.response?.data?.message || 'Unable to save event.'
      );
    } finally {
      setAdminLoading(false);
    }
  };

  // Delete event
  const handleDeleteEvent = async (eventId) => {
    const confirmed = window.confirm(
      'Are you sure you want to delete this event?'
    );

    if (!confirmed) return;

    setAdminMessage('');
    setAdminError('');

    try {
      const response = await axios.delete(
        `${API}/admin/events/${eventId}`,
        {
          headers: {
            Authorization: `Bearer ${getToken()}`
          }
        }
      );

      setAdminMessage(response.data.message);
      await fetchEvents();

      if (selectedEvent?.event_id === eventId) {
        setSelectedEvent(null);
      }
    } catch (err) {
      setAdminError(
        err.response?.data?.message || 'Unable to delete event.'
      );
    }
  };

  // Cancel edit
  const cancelEdit = () => {
    setEditingEventId(null);
    setEventForm(emptyEvent);
    setAdminMessage('');
    setAdminError('');
  };

  const totalAmount = selectedEvent
    ? Number(selectedEvent.ticket_price) * Number(ticketQuantity || 0)
    : 0;

  return (
    <div>
      {/* Navigation */}
      <nav className="navbar">
        <h2>EventHub</h2>

        <div className="nav-links">
          <a href="/">Home</a>
          <a href="#events">Events</a>
          <a href="#about">About</a>

          {loggedInUser && (
            <button className="login-btn" onClick={fetchMyBookings}>
              My Bookings
            </button>
          )}

          {loggedInUser?.role === 'admin' && (
            <button
              className="admin-nav-btn"
              onClick={() => {
                setShowAdmin(true);
                setShowBookings(false);
                setSelectedEvent(null);
                setAdminMessage('');
                setAdminError('');
              }}
            >
              Admin Dashboard
            </button>
          )}

          {!loggedInUser ? (
            <>
              <button
                className="login-btn"
                onClick={() => {
                  setShowLogin(true);
                  setShowRegister(false);
                  setLoginError('');
                }}
              >
                Login
              </button>

              <button
                className="register-btn"
                onClick={() => {
                  setShowRegister(true);
                  setShowLogin(false);
                  setRegisterMessage('');
                  setRegisterError('');
                }}
              >
                Register
              </button>
            </>
          ) : (
            <>
              <span className="welcome-user">
                Welcome, {loggedInUser.name}
              </span>

              <button className="register-btn" onClick={handleLogout}>
                Logout
              </button>
            </>
          )}
        </div>
      </nav>

      {/* Login */}
      {showLogin && (
        <section className="register-section">
          <h2>Welcome Back!</h2>

          <form onSubmit={handleLogin}>
            <input
              type="email"
              placeholder="Enter your email"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              required
            />

            <input
              type="password"
              placeholder="Enter your password"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              required
            />

            <button type="submit" disabled={loginLoading}>
              {loginLoading ? 'Logging in...' : 'Login'}
            </button>
          </form>

          {loginError && <p className="error-message">{loginError}</p>}

          <button className="close-btn" onClick={() => setShowLogin(false)}>
            Close
          </button>
        </section>
      )}

      {/* Register */}
      {showRegister && (
        <section className="register-section">
          <h2>Create Your Account</h2>

          <form onSubmit={handleRegister}>
            <input
              type="text"
              placeholder="Enter your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />

            <input
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <input
              type="password"
              placeholder="Enter your password (minimum 6 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength="6"
              required
            />

            <button type="submit" disabled={registerLoading}>
              {registerLoading ? 'Registering...' : 'Create Account'}
            </button>
          </form>

          {registerMessage && (
            <p className="success-message">{registerMessage}</p>
          )}

          {registerError && (
            <p className="error-message">{registerError}</p>
          )}

          <button className="close-btn" onClick={() => setShowRegister(false)}>
            Close
          </button>
        </section>
      )}

      {/* Hero */}
      <section className="hero">
        <h1>Discover Amazing Events</h1>
        <p>Find events, book tickets and create unforgettable memories.</p>

        <button
          onClick={() =>
            document.getElementById('events')?.scrollIntoView({
              behavior: 'smooth'
            })
          }
        >
          Explore Events
        </button>
      </section>

      {/* Admin Dashboard */}
      {showAdmin && loggedInUser?.role === 'admin' && (
        <section className="admin-section">
          <h2>Admin Dashboard</h2>
          <p className="admin-subtitle">
            Manage events on your EventHub platform.
          </p>

          <div className="admin-stats">
            <div className="admin-stat-card">
              <h3>{events.length}</h3>
              <p>Total Events</p>
            </div>

            <div className="admin-stat-card">
              <h3>
                {events.reduce(
                  (total, event) =>
                    total + Number(event.available_tickets || 0),
                  0
                )}
              </h3>
              <p>Available Tickets</p>
            </div>
          </div>

          <div className="admin-form-card">
            <h3>
              {editingEventId ? 'Edit Event' : 'Add New Event'}
            </h3>

            <form onSubmit={handleEventSubmit} className="admin-form">
              <input
                type="text"
                placeholder="Event Title"
                value={eventForm.title}
                onChange={(e) =>
                  setEventForm({ ...eventForm, title: e.target.value })
                }
                required
              />

              <textarea
                placeholder="Event Description"
                value={eventForm.description}
                onChange={(e) =>
                  setEventForm({ ...eventForm, description: e.target.value })
                }
                required
              />

              <input
                type="text"
                placeholder="Category"
                value={eventForm.category}
                onChange={(e) =>
                  setEventForm({ ...eventForm, category: e.target.value })
                }
                required
              />

              <label>Event Date</label>
              <input
                type="date"
                value={eventForm.event_date}
                onChange={(e) =>
                  setEventForm({ ...eventForm, event_date: e.target.value })
                }
                required
              />

              <label>Event Time</label>
              <input
                type="time"
                value={eventForm.event_time}
                onChange={(e) =>
                  setEventForm({ ...eventForm, event_time: e.target.value })
                }
                required
              />

              <input
                type="text"
                placeholder="Venue"
                value={eventForm.venue}
                onChange={(e) =>
                  setEventForm({ ...eventForm, venue: e.target.value })
                }
                required
              />

              <input
                type="number"
                placeholder="Ticket Price"
                min="0"
                step="0.01"
                value={eventForm.ticket_price}
                onChange={(e) =>
                  setEventForm({ ...eventForm, ticket_price: e.target.value })
                }
                required
              />

              <input
                type="number"
                placeholder="Available Tickets"
                min="0"
                step="1"
                value={eventForm.available_tickets}
                onChange={(e) =>
                  setEventForm({
                    ...eventForm,
                    available_tickets: e.target.value
                  })
                }
                required
              />

              <button type="submit" disabled={adminLoading}>
                {adminLoading
                  ? 'Saving...'
                  : editingEventId
                    ? 'Update Event'
                    : 'Add Event'}
              </button>

              {editingEventId && (
                <button
                  type="button"
                  className="close-btn"
                  onClick={cancelEdit}
                >
                  Cancel Edit
                </button>
              )}
            </form>

            {adminMessage && (
              <p className="success-message">{adminMessage}</p>
            )}

            {adminError && (
              <p className="error-message">{adminError}</p>
            )}
          </div>

          <h3 className="admin-list-title">Manage Events</h3>

          <div className="event-container">
            {events.map((event) => (
              <div className="event-card" key={event.event_id}>
                <h3>{event.title}</h3>
                <p>Category: {event.category}</p>
                <p>Date: {String(event.event_date).substring(0, 10)}</p>
                <p>Venue: {event.venue}</p>
                <p>Price: ₹{event.ticket_price}</p>
                <p>Available: {event.available_tickets}</p>

                <div className="admin-actions">
                  <button onClick={() => startEditEvent(event)}>
                    Edit
                  </button>

                  <button
                    className="delete-btn"
                    onClick={() => handleDeleteEvent(event.event_id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button
            className="close-btn"
            onClick={() => {
              setShowAdmin(false);
              cancelEdit();
            }}
          >
            Close Admin Dashboard
          </button>
        </section>
      )}

      {/* Events with Search and Filter */}
      <section className="events" id="events">
        <h2>Discover Events</h2>

        <p className="events-subtitle">
          Find the perfect event for you!
        </p>

        <div className="event-filters">
          <input
            type="text"
            placeholder="Search events by name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
          >
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
        </div>

        {loading && <p>Loading events...</p>}

        {error && <p className="error-message">{error}</p>}

        {!loading && !error && filteredEvents.length === 0 && (
          <p className="no-events">
            No events found. Try another search or category.
          </p>
        )}

        <div className="event-container">
          {filteredEvents.map((event) => (
            <div className="event-card" key={event.event_id}>
              <h3>{event.title}</h3>
              <p>{event.description}</p>
              <p>Category: {event.category}</p>
              <p>Date: {String(event.event_date).substring(0, 10)}</p>
              <p>Time: {String(event.event_time)}</p>
              <p>Location: {event.venue}</p>
              <p>Price: ₹{event.ticket_price}</p>
              <p>Available Tickets: {event.available_tickets}</p>

              <button
                onClick={() => {
                  setSelectedEvent(event);
                  setTicketQuantity(1);
                  setBookingMessage('');
                  setBookingError('');
                  setShowAdmin(false);
                  setShowBookings(false);
                }}
              >
                View Details / Book
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Event Details and Booking */}
      {selectedEvent && (
        <section className="event-details">
          <h2>Event Details</h2>
          <h3>{selectedEvent.title}</h3>
          <p>{selectedEvent.description}</p>
          <p>Category: {selectedEvent.category}</p>
          <p>Date: {String(selectedEvent.event_date).substring(0, 10)}</p>
          <p>Time: {String(selectedEvent.event_time)}</p>
          <p>Venue: {selectedEvent.venue}</p>
          <p>Ticket Price: ₹{selectedEvent.ticket_price}</p>
          <p>Available Tickets: {selectedEvent.available_tickets}</p>

          <div className="booking-form">
            <h3>Book Your Tickets</h3>

            <label htmlFor="ticketQuantity">Number of Tickets</label>
            <input
              id="ticketQuantity"
              type="number"
              min="1"
              max={selectedEvent.available_tickets}
              value={ticketQuantity}
              onChange={(e) => setTicketQuantity(e.target.value)}
            />

            <h3>Total Amount: ₹{totalAmount}</h3>

            <button
              onClick={handleBooking}
              disabled={
                bookingLoading ||
                Number(selectedEvent.available_tickets) < 1
              }
            >
              {bookingLoading ? 'Booking...' : 'Confirm Booking'}
            </button>

            {bookingMessage && (
              <p className="success-message">{bookingMessage}</p>
            )}

            {bookingError && (
              <p className="error-message">{bookingError}</p>
            )}
          </div>

          <button
            className="close-btn"
            onClick={() => setSelectedEvent(null)}
          >
            Close Details
          </button>
        </section>
      )}

      {/* My Bookings */}
      {showBookings && (
        <section className="event-details">
          <h2>My Bookings</h2>

          {bookingsLoading && <p>Loading bookings...</p>}

          {bookingsError && (
            <p className="error-message">{bookingsError}</p>
          )}

          {!bookingsLoading &&
            !bookingsError &&
            myBookings.length === 0 && (
              <p>You have not booked any tickets yet.</p>
            )}

          <div className="event-container">
            {myBookings.map((booking) => (
              <div className="event-card" key={booking.booking_id}>
                <h3>{booking.title}</h3>
                <p>Booking ID: {booking.booking_id}</p>
                <p>Event Date: {String(booking.event_date).substring(0, 10)}</p>
                <p>Venue: {booking.venue}</p>
                <p>Tickets: {booking.ticket_quantity}</p>
                <p>Total Amount: ₹{booking.total_amount}</p>
                <p>Status: {booking.booking_status}</p>
              </div>
            ))}
          </div>

          <button
            className="close-btn"
            onClick={() => setShowBookings(false)}
          >
            Close Bookings
          </button>
        </section>
      )}

      {/* About */}
      <section className="about" id="about">
        <h2>About EventHub</h2>
        <p>
          Discover events, register and book tickets easily with EventHub.
        </p>
      </section>

      {/* Footer */}
      <footer>
        <p>© 2026 EventHub. All Rights Reserved.</p>
      </footer>
    </div>
  );
}

export default App;
