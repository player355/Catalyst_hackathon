import { createContext, useContext, useState, useEffect } from 'react';
import { 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged 
} from 'firebase/auth';
import { auth } from '../services/firebase';

const AuthContext = createContext();

export function useAuth() {
  return useContext(AuthContext);
}

// Simple hash for mock password storage (NOT cryptographic, just for dev)
function simpleHash(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash |= 0;
  }
  return hash.toString();
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [userRole, setUserRole] = useState(null); // 'candidate' or 'recruiter'
  const [loading, setLoading] = useState(true);

  // Mock state for when Firebase is not configured yet
  const [mockUser, setMockUser] = useState(null);

  useEffect(() => {
    if (!auth) {
      // Firebase not initialized (missing config) — use localStorage mock
      const savedSession = localStorage.getItem('mockSession');
      if (savedSession) {
        const parsed = JSON.parse(savedSession);
        setMockUser(parsed.user);
        setUserRole(parsed.role);
      }
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      if (user) {
        const savedRole = localStorage.getItem(`role_${user.uid}`);
        setUserRole(savedRole || 'candidate');
      } else {
        setUserRole(null);
      }
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  function signup(email, password, role = 'candidate') {
    if (!auth) {
      // Mock signup with actual password storage
      const users = JSON.parse(localStorage.getItem('mockUsers') || '{}');
      if (users[email]) {
        return Promise.reject(new Error('An account with this email already exists.'));
      }
      const uid = 'user-' + Date.now();
      users[email] = { uid, passwordHash: simpleHash(password), role };
      localStorage.setItem('mockUsers', JSON.stringify(users));

      const user = { uid, email };
      const session = { user, role };
      localStorage.setItem('mockSession', JSON.stringify(session));
      setMockUser(user);
      setUserRole(role);
      return Promise.resolve(user);
    }
    return createUserWithEmailAndPassword(auth, email, password).then(cred => {
      localStorage.setItem(`role_${cred.user.uid}`, role);
      setUserRole(role);
      return cred;
    });
  }

  function login(email, password) {
    if (!auth) {
      // Mock login with password validation
      const users = JSON.parse(localStorage.getItem('mockUsers') || '{}');
      const record = users[email];
      if (!record) {
        return Promise.reject(new Error('No account found with this email. Please sign up first.'));
      }
      if (record.passwordHash !== simpleHash(password)) {
        return Promise.reject(new Error('Incorrect password. Please try again.'));
      }
      const user = { uid: record.uid, email };
      const session = { user, role: record.role };
      localStorage.setItem('mockSession', JSON.stringify(session));
      setMockUser(user);
      setUserRole(record.role);
      return Promise.resolve(user);
    }
    return signInWithEmailAndPassword(auth, email, password).then(cred => {
      const savedRole = localStorage.getItem(`role_${cred.user.uid}`);
      setUserRole(savedRole || 'candidate');
      return cred;
    });
  }

  function logout() {
    if (!auth) {
      localStorage.removeItem('mockSession');
      setMockUser(null);
      setUserRole(null);
      return Promise.resolve();
    }
    return signOut(auth).then(() => setUserRole(null));
  }

  const value = {
    currentUser: auth ? currentUser : mockUser,
    userRole,
    signup,
    login,
    logout
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
}
