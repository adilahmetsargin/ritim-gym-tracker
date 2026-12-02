import {initializeApp} from 'firebase/app';
import {getAuth} from 'firebase/auth';
import {getFirestore} from 'firebase/firestore';

const config = {
  apiKey: 'AIzaSyCJ8XImb3rsKraeqCaZOG2fwb8luCI8ZjA',
  authDomain: 'gym-tracking-6bb58.firebaseapp.com',
  projectId: 'gym-tracking-6bb58',
  storageBucket: 'gym-tracking-6bb58.firebasestorage.app',
  messagingSenderId: '550985973381',
  appId: '1:550985973381:web:e7bad159f880c43c7233ec',
};
const app=initializeApp(config);
export const auth=getAuth(app);
export const database=getFirestore(app);
