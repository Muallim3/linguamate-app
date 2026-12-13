import { useEffect, useMemo, useState } from 'react';

import {
  Languages,
  MessageCircle,
  Plus,
  Send,
  Settings,
  ChevronDown,
  Sparkles,
  History,
  Headphones,
  Mic,
  Globe,
  Loader2,
  Volume2,
  VolumeX,
  Trash2,
  ArrowLeft
} from 'lucide-react';

import './App.css';

// ================================================
// CONFIGURATION
// ================================================

const API_BASE_URL = (
  import.meta.env.VITE_API_URL || 'http://localhost:3001'
).replace(/\/$/, '');

const languages = [
  'German',
  'Arabic',
  'French',
  'Spanish',
  'Portuguese',
  'Italian',
  'Dutch',
  'Norwegian',
  'Maltese',
  'English'
];

const languageCodes = {
  German: 'de-DE',
  Arabic: 'ar-SA',
  French: 'fr-FR',
  Spanish: 'es-ES',
  Portuguese: 'pt-PT',
  Italian: 'it-IT',
  Dutch: 'nl-NL',
  Norwegian: 'nb-NO',
  Maltese: 'mt-MT',
  English: 'en-US'
};

const proficiencyLevels = [
  { code: 'A1', name: 'Beginner' },
  { code: 'A2', name: 'Elementary' },
  { code: 'B1', name: 'Intermediate' },
  { code: 'B2', name: 'Upper Intermediate' },
  { code: 'C1', name: 'Advanced' },
  { code: 'C2', name: 'Proficient' }
];

// ================================================
// CONVERSATION HELPERS
// ================================================

function makeConversation(language, level) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title: 'New conversation',
    language,
    mode: 'conversation',
    level,
    messages: [],
    updatedAt: Date.now()
  };
}

function containsArabic(text) {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(
    text || ''
  );
}

// ================================================
// WORD AUDIO COMPONENT
// ================================================

function WordAudio({ text, language, onSpeak }) {
  const isArabic =
    language === 'Arabic' || containsArabic(text);

  return (
    <div
      className="word-audio"
      dir={isArabic ? 'rtl' : 'ltr'}
      style={{
        direction: isArabic ? 'rtl' : 'ltr',
        textAlign: isArabic ? 'right' : 'left',
        fontFamily: isArabic
          ? '"Noto Naskh Arabic", "Noto Sans Arabic", Arial, sans-serif'
          : 'inherit',
        lineHeight: isArabic ? '2.1' : 'inherit'
      }}
    >
      {String(text || '').split(/(\s+)/).map((part, index) => {
        if (/^\s+$/.test(part)) {
          return part;
        }

        return (
          <button
            type="button"
            className="word-button"
            key={index}
            onClick={() => onSpeak(part, language)}
            title={`Listen to ${part}`}
            dir="auto"
          >
            {part}
          </button>
        );
      })}
    </div>
  );
}

// ================================================
// MAIN APPLICATION
// ================================================

function App() {
  const [language, setLanguage] = useState('German');

  const [level, setLevel] = useState('A1');

  // Conversation is now the ONLY mode.
  const mode = 'conversation';

  const [message, setMessage] = useState('');

  const [messages, setMessages] = useState([]);

  const [isLoading, setIsLoading] = useState(false);

  const [speechRate, setSpeechRate] = useState(0.85);

  const [speaking, setSpeaking] = useState(false);

  const [view, setView] = useState('chat');

  const [conversations, setConversations] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem('linguamate_conversations') || '[]'
      );
    } catch {
      return [];
    }
  });

  const [activeConversationId, setActiveConversationId] =
    useState(null);

  // ================================================
  // SAVE CONVERSATIONS
  // ================================================

  useEffect(() => {
    localStorage.setItem(
      'linguamate_conversations',
      JSON.stringify(conversations)
    );
  }, [conversations]);

  // ================================================
  // TEXT TO SPEECH
  // ================================================

  function speakText(text, languageName) {
    if (!text || !('speechSynthesis' in window)) {
      alert('Speech playback is not supported by this browser.');
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);

    utterance.lang = languageCodes[languageName] || 'en-US';

    utterance.rate = speechRate;

    utterance.onstart = () => setSpeaking(true);

    utterance.onend = () => setSpeaking(false);

    utterance.onerror = () => setSpeaking(false);

    window.speechSynthesis.speak(utterance);
  }

  function stopSpeaking() {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    setSpeaking(false);
  }

  // ================================================
  // START NEW CONVERSATION
  // ================================================

  function startNewConversation() {
    if (isLoading) return;

    stopSpeaking();

    const conversation = makeConversation(language, level);

    setConversations(previous => [
      conversation,
      ...previous
    ]);

    setActiveConversationId(conversation.id);

    setMessages([]);

    setMessage('');

    setView('chat');
  }

  // ================================================
  // OPEN EXISTING CONVERSATION
  // ================================================

  function openConversation(conversation) {
    if (isLoading) return;

    stopSpeaking();

    setActiveConversationId(conversation.id);

    setMessages(conversation.messages || []);

    setLanguage(conversation.language || 'German');

    setLevel(conversation.level || 'A1');

    setMessage('');

    setView('chat');
  }

  // ================================================
  // DELETE CONVERSATION
  // ================================================

  function deleteConversation(id) {
    if (!window.confirm('Delete this conversation permanently?')) {
      return;
    }

    setConversations(previous =>
      previous.filter(item => item.id !== id)
    );

    if (activeConversationId === id) {
      setActiveConversationId(null);

      setMessages([]);
    }
  }

  // ================================================
  // SEND MESSAGE TO GEMINI
  // ================================================

  async function sendMessage() {
    const userMessage = message.trim();

    if (!userMessage || isLoading) return;

    stopSpeaking();

    let conversationId = activeConversationId;

    if (!conversationId) {
      const created = makeConversation(language, level);

      conversationId = created.id;

      setActiveConversationId(created.id);

      setConversations(previous => [
        created,
        ...previous
      ]);
    }

    const userId = Date.now();

    const updatedMessages = [
      ...messages,
      {
        id: userId,
        role: 'user',
        text: userMessage
      }
    ];

    setMessages(updatedMessages);

    setMessage('');

    setIsLoading(true);

    // Save user's message immediately.

    setConversations(previous => {
      const exists = previous.some(
        item => item.id === conversationId
      );

      const firstTitle =
        userMessage.slice(0, 42) +
        (userMessage.length > 42 ? '…' : '');

      if (!exists) {
        return [
          {
            id: conversationId,
            title: firstTitle || 'New conversation',
            language,
            mode: 'conversation',
            level,
            messages: updatedMessages,
            updatedAt: Date.now()
          },
          ...previous
        ];
      }

      return previous.map(item =>
        item.id === conversationId
          ? {
              ...item,
              title:
                item.title === 'New conversation'
                  ? firstTitle
                  : item.title,
              language,
              mode: 'conversation',
              level,
              messages: updatedMessages,
              updatedAt: Date.now()
            }
          : item
      );
    });

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/chat`,
        {
          method: 'POST',

          headers: {
            'Content-Type': 'application/json'
          },

          body: JSON.stringify({
            message: userMessage,
            language,
            mode: 'conversation',
            level
          })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || 'Unable to generate a response.'
        );
      }

      const finalMessages = [
        ...updatedMessages.map(msg =>
          msg.id === userId
            ? {
                ...msg,
                detectedLanguage: data.inputDetectedLanguage,
                translation: data.inputTranslation,
                translationLanguage:
                  data.inputTranslationLanguage,
                transliteration: data.inputTransliteration,
                pronunciation: data.inputPronunciation
              }
            : msg
        ),

        {
          id: Date.now() + 1,
          role: 'assistant',
          text: data.reply,
          translation: data.translation,
          transliteration: data.transliteration,
          pronunciation: data.pronunciation
        }
      ];

      setMessages(finalMessages);

      setConversations(previous =>
        previous.map(item =>
          item.id === conversationId
            ? {
                ...item,
                messages: finalMessages,
                updatedAt: Date.now()
              }
            : item
        )
      );

    } catch (error) {
      console.error('LinguaMate chat error:', error);

      const failedMessages = [
        ...updatedMessages,
        {
          id: Date.now() + 1,
          role: 'assistant',
          text: `Sorry, something went wrong: ${error.message}`
        }
      ];

      setMessages(failedMessages);

      setConversations(previous =>
        previous.map(item =>
          item.id === conversationId
            ? {
                ...item,
                messages: failedMessages,
                updatedAt: Date.now()
              }
            : item
        )
      );

    } finally {
      setIsLoading(false);
    }
  }

  // ================================================
  // SORT CONVERSATIONS
  // ================================================

  const filteredConversations = useMemo(
    () =>
      [...conversations].sort(
        (a, b) => b.updatedAt - a.updatedAt
      ),
    [conversations]
  );

  // ================================================
  // CHAT INTERFACE
  // ================================================

  function renderChat() {
    return (
      <section className="workspace">

        <div className="conversation-header">

          <div>
            <h1>Let's talk.</h1>

            <p>
              Practice a new language through natural conversations.
            </p>
          </div>

          <div className="selectors">

            <div className="select-box">
              <Globe size={17} />

              <select
                value={language}
                onChange={e => setLanguage(e.target.value)}
                disabled={isLoading}
              >
                {languages.map(lang => (
                  <option key={lang}>{lang}</option>
                ))}
              </select>

              <ChevronDown size={15} />
            </div>

            <div className="select-box">
              <Sparkles size={17} />

              <span>Conversation Mode</span>
            </div>

            <div className="select-box">
              <GraduationIcon />

              <select
                value={level}
                onChange={e => setLevel(e.target.value)}
                disabled={isLoading}
              >
                {proficiencyLevels.map(item => (
                  <option
                    key={item.code}
                    value={item.code}
                  >
                    {item.code} - {item.name}
                  </option>
                ))}
              </select>

              <ChevronDown size={15} />
            </div>

          </div>
        </div>

        <div className="chat-area">

          {messages.length === 0 ? (

            <div className="welcome">

              <div className="welcome-icon">
                <Sparkles size={28} />
              </div>

              <h2>Your language journey starts here.</h2>

              <p>
                Start a conversation in {language}.
                Write naturally and let LinguaMate help you
                understand every word.
              </p>

              <div className="suggestions">

                {[
                  'Introduce yourself',
                  'Talk about everyday life',
                  'Practise greetings'
                ].map(item => (
                  <button
                    key={item}
                    onClick={() => setMessage(item)}
                  >
                    {item} <span>↗</span>
                  </button>
                ))}

              </div>

            </div>

          ) : (

            <div className="messages">

              {messages.map(msg => {

                const originalLanguage =
                  msg.role === 'user'
                    ? msg.detectedLanguage || 'English'
                    : language;

                return (

                  <div
                    className={`message ${
                      msg.role === 'assistant'
                        ? 'assistant-message'
                        : ''
                    }`}
                    key={msg.id}
                  >

                    <div className="message-avatar">
                      {msg.role === 'user' ? 'Y' : 'LM'}
                    </div>

                    <div className="message-content">

                      <strong>
                        {msg.role === 'user'
                          ? 'You'
                          : 'LinguaMate'}
                      </strong>

                      <WordAudio
                        text={msg.text}
                        language={originalLanguage}
                        onSpeak={speakText}
                      />

                      <button
                        className="audio-button"
                        onClick={() =>
                          speakText(msg.text, originalLanguage)
                        }
                      >
                        <Volume2 size={17} />
                        Listen to full sentence
                      </button>

                      {msg.translation && (

                        <div className="translation-card">

                          <div className="translation-heading">

                            <Languages size={15} />

                            <strong>
                              {msg.role === 'user'
                                ? `Translation (${msg.translationLanguage || language})`
                                : 'English Translation'}
                            </strong>

                          </div>

                          <WordAudio
                            text={msg.translation}
                            language={
                              msg.role === 'user'
                                ? msg.translationLanguage || language
                                : 'English'
                            }
                            onSpeak={speakText}
                          />

                          <button
                            className="audio-button"
                            onClick={() =>
                              speakText(
                                msg.translation,
                                msg.role === 'user'
                                  ? msg.translationLanguage || language
                                  : 'English'
                              )
                            }
                          >
                            <Volume2 size={17} />
                            Listen to translation
                          </button>

                        </div>
                      )}

                      {msg.transliteration && (

                        <div
                          className="transliteration-card"
                          dir="auto"
                        >
                          <strong>Transliteration</strong>

                          <p>{msg.transliteration}</p>
                        </div>
                      )}

                      {msg.pronunciation && (

                        <div
                          className="transliteration-card"
                          dir="auto"
                        >
                          <strong>Phonetic Pronunciation</strong>

                          <p>{msg.pronunciation}</p>
                        </div>
                      )}

                    </div>

                  </div>
                );
              })}

              {isLoading && (

                <div className="message assistant-message">

                  <div className="message-avatar">LM</div>

                  <div className="message-content">

                    <strong>LinguaMate</strong>

                    <p>
                      <Loader2
                        size={16}
                        className="loading-icon"
                      />
                      Thinking...
                    </p>

                  </div>

                </div>
              )}

            </div>
          )}

        </div>

        {/* MESSAGE COMPOSER */}

        <div className="composer-wrapper">

          <div className="composer">

            <textarea
              placeholder={`Write something in English or ${language}...`}
              value={message}
              disabled={isLoading}
              onChange={e => setMessage(e.target.value)}
              onKeyDown={e => {
                if (
                  e.key === 'Enter' &&
                  !e.shiftKey
                ) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
            />

            <div className="composer-footer">

              <div className="composer-tools">

                <button
                  type="button"
                  title="Stop audio"
                  onClick={stopSpeaking}
                >
                  {speaking
                    ? <VolumeX size={19} />
                    : <Headphones size={19} />}
                </button>

                <button
                  type="button"
                  title="Voice input"
                  onClick={() =>
                    alert('Voice input will be added in a future update.')
                  }
                >
                  <Mic size={19} />
                </button>

                <span>Your AI conversation companion.</span>

              </div>

              <button
                className="send-button"
                onClick={sendMessage}
                disabled={isLoading || !message.trim()}
              >
                {isLoading
                  ? <Loader2 size={17} className="loading-icon" />
                  : <Send size={17} />}
              </button>

            </div>

          </div>

          <div className="audio-settings">

            <label htmlFor="speech-rate">
              Playback speed
            </label>

            <select
              id="speech-rate"
              value={speechRate}
              onChange={e =>
                setSpeechRate(Number(e.target.value))
              }
            >
              <option value="0.65">Very slow</option>
              <option value="0.85">Slow</option>
              <option value="1">Normal</option>
              <option value="1.15">Fast</option>
            </select>

          </div>

          <p className="disclaimer">
            Understand. Communicate. Connect.
          </p>

        </div>

      </section>
    );
  }

  // ================================================
  // CONVERSATION HISTORY
  // ================================================

  function renderConversations() {
    return (

      <section className="feature-page">

        <div className="feature-heading">

          <div>
            <span className="eyebrow">YOUR WORKSPACE</span>

            <h1>Conversations</h1>

            <p>
              Your language conversations, saved automatically.
            </p>
          </div>

          <button
            className="primary-action"
            onClick={startNewConversation}
          >
            <Plus size={17} />
            New conversation
          </button>

        </div>

        {filteredConversations.length === 0 ? (

          <div className="feature-empty">

            <div className="feature-empty-icon">
              <MessageCircle size={28} />
            </div>

            <h2>Your conversations will appear here.</h2>

            <p>
              Start chatting and LinguaMate will save
              your conversations on this device.
            </p>

            <button
              className="primary-action"
              onClick={startNewConversation}
            >
              <Plus size={17} />
              Start your first conversation
            </button>

          </div>

        ) : (

          <div className="conversation-list">

            {filteredConversations.map(item => (

              <article
                className={`conversation-card ${
                  item.id === activeConversationId
                    ? 'selected'
                    : ''
                }`}
                key={item.id}
              >

                <button
                  className="conversation-open"
                  onClick={() => openConversation(item)}
                >

                  <span className="conversation-card-icon">
                    <MessageCircle size={19} />
                  </span>

                  <span className="conversation-card-main">

                    <strong>
                      {item.title || 'New conversation'}
                    </strong>

                    <small>
                      {item.language} · {item.level} ·{' '}
                      {(item.messages || []).length} messages
                    </small>

                  </span>

                  <span className="conversation-date">
                    {new Date(item.updatedAt).toLocaleDateString()}
                  </span>

                </button>

                <button
                  className="icon-action danger"
                  title="Delete conversation"
                  onClick={() => deleteConversation(item.id)}
                >
                  <Trash2 size={17} />
                </button>

              </article>

            ))}

          </div>
        )}

      </section>
    );
  }

  // ================================================
  // SETTINGS
  // ================================================

  function renderSettings() {
    return (

      <section className="feature-page">

        <div className="feature-heading">

          <div>
            <span className="eyebrow">PREFERENCES</span>

            <h1>Settings</h1>

            <p>
              Personalise your LinguaMate conversation experience.
            </p>
          </div>

        </div>

        <div className="settings-card">

          <h2>Conversation preferences</h2>

          <label>
            Preferred language

            <select
              value={language}
              onChange={e => setLanguage(e.target.value)}
            >
              {languages.map(lang => (
                <option key={lang}>{lang}</option>
              ))}
            </select>
          </label>

          <label>
            Proficiency level

            <select
              value={level}
              onChange={e => setLevel(e.target.value)}
            >
              {proficiencyLevels.map(item => (
                <option
                  key={item.code}
                  value={item.code}
                >
                  {item.code} - {item.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            Audio playback speed

            <select
              value={speechRate}
              onChange={e =>
                setSpeechRate(Number(e.target.value))
              }
            >
              <option value="0.65">Very slow</option>
              <option value="0.85">Slow</option>
              <option value="1">Normal</option>
              <option value="1.15">Fast</option>
            </select>
          </label>

          <p>
            LinguaMate automatically uses Conversation Mode.
            Your preferences apply to new conversations.
          </p>

        </div>

      </section>
    );
  }

  // ================================================
  // MAIN LAYOUT
  // ================================================

  return (

    <div className="app">

      <aside className="sidebar">

        {/* BRAND */}

        <div className="brand">

          <div className="brand-icon">
            <Languages size={23} />
          </div>

          <span>
            Lingua<span className="brand-highlight">Mate</span>
          </span>

        </div>

        {/* NEW CHAT */}

        <button
          className="new-chat"
          onClick={startNewConversation}
        >
          <Plus size={18} />
          New Conversation
        </button>

        <div className="sidebar-label">
          WORKSPACE
        </div>

        {/* CONVERSATIONS */}

        <button
          className={`side-link ${
            view === 'chat' ? 'active' : ''
          }`}
          onClick={() => setView('chat')}
        >
          <MessageCircle size={18} />
          Conversations
        </button>

        {/* HISTORY */}

        <button
          className={`side-link ${
            view === 'history' ? 'active' : ''
          }`}
          onClick={() => setView('history')}
        >
          <History size={18} />
          History
        </button>

        {/* BOTTOM */}

        <div className="sidebar-bottom">

          <button
            className={`side-link ${
              view === 'settings' ? 'active' : ''
            }`}
            onClick={() => setView('settings')}
          >
            <Settings size={18} />
            Settings
          </button>

          <div className="profile">

            <div className="avatar">LM</div>

            <div>
              <strong>My Workspace</strong>
              <small>AI Conversation Companion</small>
            </div>

          </div>

        </div>

      </aside>

      {/* MAIN CONTENT */}

      <main className="main">

        <header className="topbar">

          <div>

            <span className="breadcrumb">
              Workspace /
            </span>

            <strong>
              {view === 'chat'
                ? 'Conversation'
                : view === 'history'
                  ? 'History'
                  : 'Settings'}
            </strong>

          </div>

          <div className="top-actions">

            <span className="online-dot"></span>

            <span>AI Assistant</span>

          </div>

        </header>

        {view === 'chat' && renderChat()}

        {view === 'history' && renderConversations()}

        {view === 'settings' && renderSettings()}

      </main>

    </div>
  );
}

// ================================================
// LEVEL ICON
// ================================================

function GraduationIcon() {
  return (
    <span
      style={{
        fontSize: '17px',
        lineHeight: 1
      }}
    >
      🎓
    </span>
  );
}

export default App;