/**
 * Authentication Service for SEENta
 * Connects directly to the Backend Database (server/data/users.json via API)
 * with robust local fallback for resilience.
 */

const SESSION_STORAGE_KEY = 'seenta_session';
const rawApiUrl = (import.meta.env.VITE_API_URL || '/api').trim().replace(/\/+$/, '');
const API_URL = rawApiUrl.endsWith('/api') ? rawApiUrl : `${rawApiUrl}/api`;

function normalizeSessionUser(user) {
  if (!user) return null;
  if (user.role === 'admin') {
    return {
      ...user,
      fullName: 'Campus Administrator',
      full_name: 'Campus Administrator'
    };
  }
  return user;
}

export const authService = {
  /**
   * Strictly validates institutional university domain
   */
  validateUniversityDomain(email) {
    if (!email || typeof email !== 'string') {
      return { isValid: false, role: null, error: 'Email address is required.' };
    }

    const cleanEmail = email.trim().toLowerCase();
    const studentDomain = '@iskolarngbayan.pup.edu.ph';
    const facultyDomain = '@pup.edu.ph';

    if (cleanEmail.endsWith(studentDomain)) {
      return {
        isValid: true,
        role: 'student',
        domain: studentDomain,
        roleLabel: 'PUP Student',
        message: 'Valid student institutional account (@iskolarngbayan.pup.edu.ph)'
      };
    }

    if (cleanEmail.endsWith(facultyDomain)) {
      const isAdminAccount = cleanEmail.startsWith('security') || cleanEmail.startsWith('admin');
      return {
        isValid: true,
        role: isAdminAccount ? 'admin' : 'faculty',
        domain: facultyDomain,
        roleLabel: isAdminAccount ? 'Campus Security Staff' : 'Faculty / Professor',
        message: 'Valid university institutional account (@pup.edu.ph)'
      };
    }

    return {
      isValid: false,
      role: null,
      error: 'Registration is restricted strictly to official PUP Webmail accounts (@iskolarngbayan.pup.edu.ph for students or @pup.edu.ph for faculty/staff).'
    };
  },

  validateIdNumber(idNumber) {
    if (!idNumber || idNumber.trim().length < 4) {
      return { isValid: false, error: 'Student or Employee ID must be at least 4 characters.' };
    }
    return { isValid: true };
  },

  validateContactNumber(contactNumber) {
    const clean = (contactNumber || '').replace(/[\s-]/g, '');
    const regex = /^(09|\+639)\d{9}$/;
    if (!regex.test(clean)) {
      return {
        isValid: false,
        error: 'Please enter a valid Philippine mobile number (e.g., 09171234567 or +639171234567).'
      };
    }
    return { isValid: true };
  },

  /**
   * Registers a new user into the Backend Database (server/data/users.json)
   */
  async register(userData) {
    const cleanEmail = userData.email.trim().toLowerCase();
    const domainCheck = this.validateUniversityDomain(cleanEmail);
    if (!domainCheck.isValid) {
      throw new Error(domainCheck.error);
    }

    const payload = {
      email: cleanEmail,
      password: userData.password,
      firstName: userData.firstName || '',
      lastName: userData.lastName || '',
      fullName: userData.fullName || `${userData.lastName}, ${userData.firstName}`,
      studentId: (userData.studentId || '').trim(),
      contactNumber: (userData.contactNumber || '').trim(),
      role: userData.role || domainCheck.role
    };

    try {
      const response = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      let data = {};
      try {
        const text = await response.text();
        data = text ? JSON.parse(text) : {};
      } catch {
        data = {};
      }

      if (!response.ok) {
        throw new Error(data.error || `Registration failed (status ${response.status}).`);
      }

      // Save user session
      const normalized = normalizeSessionUser(data);
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(normalized));
      return normalized;
    } catch (err) {
      if (err.message === 'Failed to fetch' || err.name === 'TypeError' || err.message?.includes('JSON')) {
        throw new Error('Backend server is offline! Please start the backend server by running "npm run dev" or "npm run dev:backend" in your terminal.');
      }
      console.error('Backend registration error:', err.message);
      throw err;
    }
  },

  /**
   * Logs in against the Backend Database (server/data/users.json)
   */
  async login(email, password) {
    const cleanEmail = email.trim().toLowerCase();

    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail, password })
      });

      let data = {};
      try {
        const text = await response.text();
        data = text ? JSON.parse(text) : {};
      } catch {
        data = {};
      }

      if (!response.ok) {
        if (response.status === 502 || response.status === 504 || response.status === 503) {
          throw new Error('Backend server is starting up or temporarily unreachable on port 5000. Please wait a moment and try again.');
        }
        const err = new Error(data.error || 'Invalid university email or password.');
        err.notRegistered = !!data.notRegistered;
        err.status = response.status;
        throw err;
      }

      const normalized = normalizeSessionUser(data);
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(normalized));
      return normalized;
    } catch (err) {
      if (err.message === 'Failed to fetch' || err.name === 'TypeError' || err.message?.includes('JSON')) {
        throw new Error('Backend server connection issue! Please ensure the backend is running ("npm run dev") and try again.');
      }
      console.error('Backend login error:', err.message);
      throw err;
    }
  },

  /**
   * Check if an email is already registered in the database
   */
  async checkEmail(email) {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail) return { exists: false };

    try {
      const response = await fetch(`${API_URL}/auth/check-email?email=${encodeURIComponent(cleanEmail)}`);
      if (response.ok) {
        const text = await response.text();
        return text ? JSON.parse(text) : { exists: false };
      }
    } catch (err) {
      console.warn('Could not check email existence:', err.message);
    }
    return { exists: false };
  },

  /**
   * Fetch all registered users from the backend database
   */
  async getAllUsers() {
    try {
      const session = this.getCurrentUser();
      const headers = session?.token ? { Authorization: `Bearer ${session.token}` } : {};
      const res = await fetch(`${API_URL}/users`, { headers });
      if (res.ok) {
        const text = await res.text();
        return text ? JSON.parse(text) : [];
      }
    } catch (err) {
      console.warn('Could not fetch users from backend database:', err);
    }
    return [];
  },

  /**
   * Get current authenticated user session from localStorage
   */
  getCurrentUser() {
    try {
      const session = localStorage.getItem(SESSION_STORAGE_KEY);
      return session ? normalizeSessionUser(JSON.parse(session)) : null;
    } catch {
      return null;
    }
  },

  /**
   * Logout user
   */
  logout() {
    localStorage.removeItem(SESSION_STORAGE_KEY);
  },

  async resetPassword({ email, otp, newPassword }) {
    const response = await fetch(`${API_URL}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, otp, newPassword })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || 'Failed to reset password.');
    }
    return data;
  }
};
