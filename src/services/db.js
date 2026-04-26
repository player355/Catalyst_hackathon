import { 
  collection, 
  addDoc, 
  query, 
  where, 
  getDocs, 
  orderBy 
} from 'firebase/firestore';
import { db } from './firebase';

const DASHBOARDS_COLLECTION = 'dashboards';

export async function saveDashboard(userId, email, dashboardData) {
  const dataToSave = {
    userId,
    candidateEmail: email,
    createdAt: new Date().toISOString(),
    ...dashboardData
  };

  if (!db) {
    // Mock save to localStorage
    const existing = JSON.parse(localStorage.getItem('mockDashboards') || '[]');
    existing.push(dataToSave);
    localStorage.setItem('mockDashboards', JSON.stringify(existing));
    return Promise.resolve(dataToSave);
  }

  try {
    const docRef = await addDoc(collection(db, DASHBOARDS_COLLECTION), dataToSave);
    return { id: docRef.id, ...dataToSave };
  } catch (error) {
    console.error("Error saving dashboard:", error);
    throw error;
  }
}

export async function getUserDashboards(userId) {
  if (!db) {
    // Mock fetch from localStorage
    const existing = JSON.parse(localStorage.getItem('mockDashboards') || '[]');
    return Promise.resolve(
      existing
        .filter(d => d.userId === userId)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    );
  }

  try {
    const q = query(
      collection(db, DASHBOARDS_COLLECTION),
      where("userId", "==", userId),
    );
    
    const querySnapshot = await getDocs(q);
    const dashboards = [];
    querySnapshot.forEach((doc) => {
      dashboards.push({ id: doc.id, ...doc.data() });
    });
    
    // Sort in memory (newest first)
    return dashboards.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  } catch (error) {
    console.error("Error fetching dashboards:", error);
    throw error;
  }
}

export async function getDashboardsByEmail(candidateEmail) {
  if (!db) {
    // Mock fetch from localStorage by candidate email
    const existing = JSON.parse(localStorage.getItem('mockDashboards') || '[]');
    return Promise.resolve(
      existing
        .filter(d => d.candidateEmail === candidateEmail)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    );
  }

  try {
    const q = query(
      collection(db, DASHBOARDS_COLLECTION),
      where("candidateEmail", "==", candidateEmail),
    );
    
    const querySnapshot = await getDocs(q);
    const dashboards = [];
    querySnapshot.forEach((doc) => {
      dashboards.push({ id: doc.id, ...doc.data() });
    });
    
    return dashboards.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  } catch (error) {
    console.error("Error fetching dashboards by email:", error);
    throw error;
  }
}
