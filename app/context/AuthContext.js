import React, { createContext, useState, useEffect, useContext } from 'react';
import { supabase, getUserProfile, updateUserProfile } from '../lib/supabase.ts';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    console.log('AuthContext: Initializing auth state');
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      console.log('AuthContext: Initial session check:', session ? 'session exists' : 'no session');
      if (session?.user) {
        loadUserProfile(session.user);
      } else {
        console.log('AuthContext: No session, setting loading to false');
        setIsLoading(false);
      }
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('AuthContext: Auth state change:', event, session ? 'session exists' : 'no session');
        if (session?.user) {
          await loadUserProfile(session.user);
        } else {
          console.log('AuthContext: No session, clearing user and setting loading to false');
          setUser(null);
          setIsLoading(false);
        }
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  const loadUserProfile = async (authUser) => {
    try {
      const profile = await getUserProfile(authUser.id);
      if (profile) {
        // Load emergency contacts
        const { data: emergencyContacts, error: contactsError } = await supabase
          .from('emergency_contacts')
          .select('*')
          .eq('user_id', authUser.id)
          .order('priority', { ascending: true });

        if (contactsError) {
          console.error('Error loading emergency contacts:', contactsError);
        }

        setUser({
          ...authUser,
          profile: profile,
          emergencyContacts: emergencyContacts || []
        });
      } else {
        // Create profile if it doesn't exist
        const { data: newProfile, error } = await supabase
          .from('profiles')
          .insert({
            id: authUser.id,
            username: authUser.email?.split('@')[0] || 'user',
            first_name: '',
            last_name: '',
          })
          .select()
          .single();

        if (!error && newProfile) {
          setUser({
            ...authUser,
            profile: newProfile,
            emergencyContacts: []
          });
        }
      }
    } catch (error) {
      console.error('Error loading user profile:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (email, password, deviceInfo = {}) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      // User profile will be loaded automatically via auth state change
      return { success: true };
    } catch (error) {
      console.error('Login error:', error);
      return { success: false, error: 'Network error. Please try again.' };
    }
  };

  const register = async (email, password, firstName, lastName, username) => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            username,
            first_name: firstName,
            last_name: lastName,
          }
        }
      });

      if (error) {
        return { success: false, error: error.message };
      }

      return { success: true };
    } catch (error) {
      console.error('Register error:', error);
      return { success: false, error: 'Network error. Please try again.' };
    }
  };

  const logout = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.error('Logout error:', error);
      }
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const getProfile = async () => {
    if (!user) return null;

    try {
      const profile = await getUserProfile(user.id);
      if (profile) {
        setUser({
          ...user,
          profile: profile
        });
        return profile;
      }
      return null;
    } catch (error) {
      console.error('Get profile error:', error);
      return null;
    }
  };

  const updateProfile = async (updates) => {
    if (!user) return { success: false, error: 'Not authenticated' };

    try {
      const updatedProfile = await updateUserProfile(user.id, updates);
      setUser({
        ...user,
        profile: updatedProfile
      });
      return { success: true, data: updatedProfile };
    } catch (error) {
      console.error('Update profile error:', error);
      return { success: false, error: error.message || 'Network error. Please try again.' };
    }
  };

  const value = {
    user,
    isLoading,
    login,
    register,
    logout,
    getProfile,
    updateProfile,
    isAuthenticated: !!user,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthProvider;
