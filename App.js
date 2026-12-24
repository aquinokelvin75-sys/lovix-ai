
import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, Image,
  ScrollView, StyleSheet, ActivityIndicator, Alert
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { createClient } from '@supabase/supabase-js';

// SUPABASE
const SUPABASE_URL = 'https://zxztiagollilnglqhipm.supabase.co';
const SUPABASE_KEY = 'sb_publishable_GBj0Yu-PcdYlYkfcAY--wA_3O5wSeRk';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// GEMINI
const SERVER_URL = 'https://jolly-mouse-b29d.aquinokelvin75.workers.dev';

// LOGO: archivo dentro de la carpeta assets
const LOVIX_LOGO = require('./assets/lovix-logo.png');

export default function App() {
  const [screen, setScreen] = useState('login');
  const [language, setLanguage] = useState('ES');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState(null);
  const [replies, setReplies] = useState([]);

  const en = language === 'EN';

  const say = (es, english) =>
    setMessage(en ? english : es);

  const validEmail = value =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const errorText = error => {
    const m = (error?.message || '').toLowerCase();

    if (m.includes('invalid login credentials')) {
      return en ? 'Incorrect email or password.' :
        'El correo o la contraseña son incorrectos.';
    }

    if (m.includes('email not confirmed')) {
      return en ? 'Please confirm your email first.' :
        'Confirma tu correo electrónico antes de iniciar sesión.';
    }

    if (m.includes('already registered')) {
      return en ? 'This email is already registered.' :
        'Este correo ya está registrado. Inicia sesión.';
    }

    if (m.includes('fetch') || m.includes('network')) {
      return en ? 'Connection failed. Check your internet.' :
        'Falló la conexión. Revisa tu internet.';
    }

    return error?.message ||
      (en ? 'An error occurred.' : 'Ocurrió un error.');
  };

  // REGISTRO
  const register = async () => {
    setMessage('');

    if (!username.trim() || !email.trim() || !password) {
      say('Completa todos los campos.', 'Complete all fields.');
      return;
    }

    if (!validEmail(email)) {
      say('Escribe un correo válido.', 'Enter a valid email.');
      return;
    }

    if (password.length < 6) {
      say('La contraseña debe tener al menos 6 caracteres.',
        'Password must have at least 6 characters.');
      return;
    }

    setBusy(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: { username: username.trim() }
        }
      });

      if (error) throw error;

      if (data.session) {
        setScreen('home');
        setMessage('');
      } else {
        setPassword('');
        setScreen('login');
        say(
          'Cuenta creada. Revisa tu correo para confirmar la cuenta y después inicia sesión.',
          'Account created. Check your email to confirm it, then sign in.'
        );
      }
    } catch (error) {
      setMessage(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  // INICIAR SESIÓN
  const login = async () => {
    setMessage('');

    if (!email.trim() || !password) {
      say('Escribe tu correo y contraseña.',
        'Enter your email and password.');
      return;
    }

    if (!validEmail(email)) {
      say('El correo electrónico no es válido.',
        'The email address is not valid.');
      return;
    }

    setBusy(true);

    try {
      const { data, error } =
        await supabase.auth.signInWithPassword({
          email: email.trim().toLowerCase(),
          password
        });

      if (error) throw error;

      if (!data.session) {
        say('No se pudo iniciar sesión.',
          'Sign-in was not completed.');
        return;
      }

      setScreen('home');
      setMessage('');
    } catch (error) {
      setMessage(errorText(error));
    } finally {
      setBusy(false);
    }
  };

  // CERRAR SESIÓN
  const logout = async () => {
    const { error } = await supabase.auth.signOut();

    if (error) {
      Alert.alert('LOVIX AI', errorText(error));
      return;
    }

    setScreen('login');
    setPassword('');
    setPhoto(null);
    setReplies([]);
  };

  // ELEGIR CAPTURA
  const choosePhoto = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          'LOVIX AI',
          en ? 'Allow photo access.' :
            'Permite el acceso a tus fotos.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
        base64: true
      });

      if (!result.canceled && result.assets?.[0]) {
        const asset = result.assets[0];

        if (!asset.base64) {
          Alert.alert('LOVIX AI', 'No se pudo leer la imagen.');
          return;
        }

        setPhoto({
          uri: asset.uri,
          base64: asset.base64,
          mimeType: asset.mimeType || 'image/jpeg'
        });

        setReplies([]);
      }
    } catch (error) {
      Alert.alert('LOVIX AI', error.message);
    }
  };

  // GENERAR RESPUESTAS CON GEMINI
  const generate = async () => {
    if (!photo || busy) return;

    setBusy(true);
    setReplies([]);

    try {
      const response = await fetch(`${SERVER_URL}/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          imageBase64: photo.base64,
          mimeType: photo.mimeType,
          language,
          conversation: ''
        })
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || result.message || 'AI server error'
        );
      }

      let answers =
        result.replies || result.responses || result.answers;

      if (!answers && result.text) {
        answers = result.text.split('\n').filter(Boolean);
      }

      if (!Array.isArray(answers) || !answers.length) {
        throw new Error('No replies received.');
      }

      setReplies(answers.slice(0, 3));
    } catch (error) {
      Alert.alert('LOVIX AI', error.message);
    } finally {
      setBusy(false);
    }
  };

  // BOTÓN
  const Button = ({ title, action, disabled }) => (
    <TouchableOpacity
      style={[styles.button, disabled && styles.disabled]}
      onPress={action}
      disabled={disabled}
    >
      <Text style={styles.buttonText}>{title}</Text>
    </TouchableOpacity>
  );

  // LOGIN Y REGISTRO
  if (screen !== 'home') {
    const registering = screen === 'register';

    return (
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.auth}
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity
          style={styles.language}
          onPress={() => {
            setLanguage(en ? 'ES' : 'EN');
            setMessage('');
          }}
        >
          <Text style={styles.red}>
            {en ? 'ESPAÑOL' : 'ENGLISH'}
          </Text>
        </TouchableOpacity>

        <Image
          source={LOVIX_LOGO}
          style={styles.logoImage}
        />

        <Text style={styles.logo}>LOVIX AI</Text>

        <Text style={styles.subtitle}>
          {en
            ? 'Your AI conversation assistant'
            : 'Tu asistente inteligente de conversaciones'}
        </Text>

        <Text style={styles.heading}>
          {registering
            ? (en ? 'Create account' : 'Crear cuenta')
            : (en ? 'Welcome back' : 'Bienvenido')}
        </Text>

        {registering && (
          <TextInput
            style={styles.input}
            placeholder={en ? 'Username' : 'Nombre de usuario'}
            placeholderTextColor="#888"
            value={username}
            onChangeText={setUsername}
          />
        )}

        <TextInput
          style={styles.input}
          placeholder={en ? 'Email' : 'Correo electrónico'}
          placeholderTextColor="#888"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
        />

        <TextInput
          style={styles.input}
          placeholder={en ? 'Password' : 'Contraseña'}
          placeholderTextColor="#888"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
        />

        {message !== '' && (
          <View style={styles.messageBox}>
            <Text style={styles.message}>{message}</Text>
          </View>
        )}

        <Button
          title={
            busy
              ? (en ? 'PLEASE WAIT...' : 'ESPERA...')
              : registering
                ? (en ? 'CREATE ACCOUNT' : 'CREAR CUENTA')
                : (en ? 'SIGN IN' : 'INICIAR SESIÓN')
          }
          action={registering ? register : login}
          disabled={busy}
        />

        <TouchableOpacity
          style={styles.switch}
          onPress={() => {
            setScreen(registering ? 'login' : 'register');
            setMessage('');
          }}
        >
          <Text style={styles.red}>
            {registering
              ? (en
                ? 'Already have an account? Sign in'
                : '¿Ya tienes cuenta? Inicia sesión')
              : (en
                ? 'Create a new account'
                : 'Crear una cuenta nueva')}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    );
  }

  // PANTALLA PRINCIPAL
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.brand}>
          <Image
            source={LOVIX_LOGO}
            style={styles.headerLogoImage}
          />
          <Text style={styles.headerLogo}>LOVIX AI</Text>
        </View>

        <TouchableOpacity
          onPress={() => setLanguage(en ? 'ES' : 'EN')}
        >
          <Text style={styles.red}>{en ? 'ES' : 'EN'}</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={logout}>
          <Text style={styles.red}>
            {en ? 'LOG OUT' : 'SALIR'}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.home}>
        <Text style={styles.heading}>
          {en ? 'What should you reply?' :
            '¿Qué deberías responder?'}
        </Text>

        <Text style={styles.subtitle}>
          {en
            ? 'Upload a conversation screenshot.'
            : 'Sube una captura de conversación.'}
        </Text>

        <Button
          title={en ? 'SELECT SCREENSHOT' :
            'SELECCIONAR CAPTURA'}
          action={choosePhoto}
        />

        {photo && (
          <Image
            source={{ uri: photo.uri }}
            style={styles.preview}
          />
        )}

        <Button
          title={en ? 'GENERATE 3 REPLIES' :
            'GENERAR 3 RESPUESTAS'}
          action={generate}
          disabled={!photo || busy}
        />

        {busy && (
          <ActivityIndicator
            color="#ff1744"
            size="large"
            style={{ marginTop: 15 }}
          />
        )}

        {replies.map((reply, index) => (
          <View style={styles.reply} key={index}>
            <Text style={styles.red}>
              {[
                en ? 'ROMANTIC' : 'ROMÁNTICA',
                en ? 'FLIRTY' : 'COQUETA',
                en ? 'FUNNY' : 'DIVERTIDA'
              ][index]}
            </Text>

            <Text style={styles.replyText}>{reply}</Text>

            <TouchableOpacity
              style={styles.button}
              onPress={() => Alert.alert('LOVIX AI', reply)}
            >
              <Text style={styles.buttonText}>
                {en ? 'VIEW REPLY' : 'VER RESPUESTA'}
              </Text>
            </TouchableOpacity>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#080808'
  },
  auth: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 25
  },
  logoImage: {
    width: 180,
    height: 180,
    resizeMode: 'contain',
    alignSelf: 'center',
    marginBottom: 8
  },
  logo: {
    color: '#ff1744',
    fontSize: 40,
    fontWeight: '900',
    textAlign: 'center',
    marginBottom: 8
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  headerLogoImage: {
    width: 45,
    height: 45,
    resizeMode: 'contain'
  },
  headerLogo: {
    color: '#ff1744',
    fontSize: 22,
    fontWeight: '900'
  },
  subtitle: {
    color: '#aaa',
    textAlign: 'center',
    marginBottom: 25
  },
  heading: {
    color: '#fff',
    fontSize: 25,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 20
  },
  input: {
    backgroundColor: '#191919',
    color: '#fff',
    borderColor: '#444',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginBottom: 14,
    fontSize: 16
  },
  button: {
    backgroundColor: '#e50935',
    padding: 17,
    borderRadius: 12,
    alignItems: 'center',
    marginVertical: 10
  },
  disabled: {
    opacity: 0.5
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold'
  },
  red: {
    color: '#ff4969',
    fontWeight: 'bold'
  },
  language: {
    alignSelf: 'flex-end',
    marginBottom: 15
  },
  switch: {
    alignItems: 'center',
    padding: 20
  },
  messageBox: {
    backgroundColor: '#321018',
    borderColor: '#ff4969',
    borderWidth: 1,
    borderRadius: 10,
    padding: 13,
    marginVertical: 10
  },
  message: {
    color: '#ffb6c3',
    textAlign: 'center',
    lineHeight: 22
  },
  header: {
    paddingTop: 48,
    padding: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomColor: '#333',
    borderBottomWidth: 1
  },
  home: {
    padding: 22,
    paddingBottom: 50
  },
  preview: {
    width: '100%',
    height: 260,
    resizeMode: 'contain',
    backgroundColor: '#191919',
    marginVertical: 15
  },
  reply: {
    backgroundColor: '#191919',
    borderRadius: 12,
    padding: 18,
    marginTop: 15
  },
  replyText: {
    color: '#fff',
    fontSize: 17,
    lineHeight: 25
  }
});

