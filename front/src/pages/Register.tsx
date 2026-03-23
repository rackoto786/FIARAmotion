import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import carImage from '@/assets/navara-car.png';
import ceresLogo from '@/assets/ceres-logo.png';
import promesLogo from '@/assets/promes-logo.png';
import { User, Lock, CreditCard, Mail, Shield, Fingerprint, Eye, ArrowRight, HelpCircle } from 'lucide-react';
import { AuthorSignature } from '@/components/common/AuthorSignature';

const Register: React.FC = () => {
  const navigate = useNavigate();
  const { register, isLoading } = useAuth();
  const [formData, setFormData] = useState({
    name: '',
    matricule: '',
    email: '',
    password: ''
  });

  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!formData.name || !formData.matricule || !formData.email || !formData.password) {
      setError('Veuillez remplir tous les champs');
      return;
    }

    try {
      const result = await register(formData.name, formData.matricule, formData.email, formData.password);
      if (result.success) {
        navigate('/pending-approval');
      } else {
        setError(result.error || "Erreur lors de l'inscription");
      }
    } catch (err) {
      setError("Une erreur est survenue.");
    }
  };

  return (
    <div className="portal-root">
      {/* Top Navigation / Logos */}
      <header className="portal-header">
        <div className="portal-logo-container">
          <div className="portal-icon-box">
            <Shield className="portal-shield-icon" />
          </div>
          <div className="portal-brand">
            <span className="brand-main">CERES</span>
            <span className="brand-sub">SYSTEMS</span>
          </div>
        </div>
      </header>

      <main className="portal-container animate-fade-in">
        {/* Left Side: Hero / Status */}
        <section className="portal-hero animate-slide-up">
          <div className="hero-status-badge">
            <span className="status-dot"></span>
            INITIALIZING NEW OPERATOR
          </div>

          <div className="hero-image-container">
            <div className="hero-logo-promes">
              <div className="hero-logo-box">
                <img src={promesLogo} alt="PROMES" className="hero-logo" />
              </div>
            </div>
            <div className="hero-logo-ceres">
              <div className="hero-logo-box">
                <img src={ceresLogo} alt="CERES" className="hero-logo" />
              </div>
            </div>
            <img src={carImage} alt="Navara" className="hero-bg-image" />
            <div className="hero-overlay-content">
              <h1 className="hero-title" style={{ fontSize: '40px', maxWidth: '600px' }}>
                “Créez votre compte et prenez le volant de votre gestion de flottes”
              </h1>
            </div>
          </div>
        </section>

        {/* Right Side: Register Form */}
        <section className="portal-access animate-slide-up delay-1">
          <div className="access-card">
            <div className="access-header">
              <div className="access-label">
                <span className="label-line"></span>
                CRÉATION DE COMPTE
              </div>
              <h2 className="access-title">REJOINDRE.</h2>
              <p className="access-subtitle">Enregistrez un nouvel accès administrateur</p>
            </div>

            {error && (
              <div className="portal-alert error animate-shake">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="access-form">
              <div className="portal-input-group animate-fade-in delay-2">
                <label className="portal-label">NOM COMPLET</label>
                <div className="portal-input-wrapper">
                  <input
                    type="text"
                    placeholder="Votre nom complet"
                    className="portal-input"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                  <User className="portal-input-icon" />
                </div>
              </div>

              <div className="portal-input-group animate-fade-in delay-3">
                <label className="portal-label">MATRICULE</label>
                <div className="portal-input-wrapper">
                  <input
                    type="text"
                    placeholder="Numéro de matricule"
                    className="portal-input"
                    value={formData.matricule}
                    onChange={(e) => setFormData({ ...formData, matricule: e.target.value })}
                  />
                  <Fingerprint className="portal-input-icon" />
                </div>
              </div>

              <div className="portal-input-group animate-fade-in delay-4">
                <label className="portal-label">ADRESSE EMAIL</label>
                <div className="portal-input-wrapper">
                  <input
                    type="email"
                    placeholder="email@domaine.com"
                    className="portal-input"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  />
                  <Mail className="portal-input-icon" />
                </div>
              </div>

              <div className="portal-input-group animate-fade-in delay-5">
                <label className="portal-label">MOT DE PASSE</label>
                <div className="portal-input-wrapper">
                  <input
                    type="password"
                    placeholder="••••••••"
                    className="portal-input"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  />
                  <Eye className="portal-input-icon" />
                </div>
              </div>

              <button
                type="submit"
                className="portal-submit-btn animate-fade-in delay-6"
                disabled={isLoading}
              >
                <span>{isLoading ? 'INSCRIPTION...' : 'CRÉER MON ACCÈS'}</span>
                <ArrowRight className="btn-arrow" />
              </button>
            </form>

            <div className="access-footer animate-fade-in delay-7">
              <div className="carousel-dots">
                <span className="dot active"></span>
                <span className="dot"></span>
                <span className="dot"></span>
                <span className="dot"></span>
              </div>
              <button className="register-redirect" onClick={() => navigate('/login')}>
                Vous avez déjà un compte ? Se connecter
              </button>
              
              <div className="mt-4 pt-4 border-t border-white/5 opacity-50 hover:opacity-100 transition-opacity">
                <AuthorSignature />
              </div>
            </div>
          </div>
        </section>
      </main>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;500;600;700;800&family=Inter:wght@400;500;600;700&display=swap');

        :root {
          --portal-bg: #050a0a;
          --portal-card: #0a1212;
          --portal-accent: #00f29f;
          --portal-text: #ffffff;
          --portal-gray: #64748b;
          --portal-border: #1a2525;
        }

        .portal-root {
          min-height: 100vh;
          background-color: var(--portal-bg);
          color: var(--portal-text);
          font-family: 'Inter', sans-serif;
          display: flex;
          flex-direction: column;
          overflow-x: hidden;
        }

        /* Header Styles */
        .portal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 24px 48px;
          z-index: 100;
        }

        .portal-logo-container {
          display: flex;
          align-items: center;
          gap: 16px;
        }

        .portal-icon-box {
          background: rgba(0, 242, 159, 0.1);
          padding: 10px;
          border-radius: 12px;
          border: 1px solid rgba(0, 242, 159, 0.2);
        }

        .portal-shield-icon {
          color: var(--portal-accent);
          width: 24px;
          height: 24px;
        }

        .portal-brand {
          display: flex;
          flex-direction: column;
          font-family: 'Outfit', sans-serif;
          letter-spacing: 2px;
        }

        .brand-main {
          font-size: 20px;
          font-weight: 800;
        }

        .brand-sub {
          font-size: 14px;
          font-weight: 500;
          color: var(--portal-accent);
          opacity: 0.8;
          margin-top: -4px;
        }

        /* Main Container */
        .portal-container {
          flex: 1;
          display: grid;
          grid-template-columns: 1fr 480px;
          padding: 0 48px 48px;
          gap: 48px;
          max-width: 1600px;
          margin: 0 auto;
          width: 100%;
        }

        /* Hero Section */
        .portal-hero {
          position: relative;
          display: flex;
          flex-direction: column;
          gap: 24px;
        }

        .hero-status-badge {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          background: rgba(255, 255, 255, 0.05);
          padding: 8px 16px;
          border-radius: 40px;
          font-size: 12px;
          font-weight: 600;
          letter-spacing: 1px;
          width: fit-content;
          border: 1px solid rgba(255, 255, 255, 0.1);
        }

        .status-dot {
          width: 6px;
          height: 6px;
          background: var(--portal-accent);
          border-radius: 50%;
          box-shadow: 0 0 10px var(--portal-accent);
          animation: pulse 2s infinite;
        }

        @keyframes pulse {
          0% { opacity: 0.4; }
          50% { opacity: 1; }
          100% { opacity: 0.4; }
        }

        .hero-image-container {
          flex: 1;
          position: relative;
          border-radius: 40px;
          overflow: hidden;
          background: #000;
          border: 1px solid var(--portal-border);
        }

        .hero-logo-promes {
          position: absolute;
          top: 32px;
          left: 32px;
          z-index: 20;
        }

        .hero-logo-ceres {
          position: absolute;
          top: 32px;
          right: 32px;
          z-index: 20;
        }

        .hero-logo-box {
          background: white;
          padding: 16px 24px;
          border-radius: 20px;
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
          transition: all 0.3s ease;
        }

        .hero-logo-box:hover {
          transform: translateY(-2px);
        }

        .hero-logo {
          height: 85px;
          object-fit: contain;
        }

        .hero-bg-image {
          width: 100%;
          height: 100%;
          object-fit: cover;
          opacity: 0.5;
        }

        .hero-overlay-content {
          position: absolute;
          bottom: 48px;
          left: 48px;
          z-index: 10;
        }

        .hero-title {
          font-family: 'Outfit', sans-serif;
          font-size: 64px;
          font-weight: 800;
          line-height: 1;
          margin-bottom: 32px;
        }

        .accent-text {
          color: var(--portal-accent);
        }

        .hero-stats {
          display: flex;
          gap: 48px;
        }

        .stat-item {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .stat-label {
          font-size: 12px;
          color: var(--portal-accent);
          font-weight: 700;
          letter-spacing: 1px;
        }

        .stat-value {
          font-size: 18px;
          font-weight: 700;
          letter-spacing: 1px;
        }

        /* Access Card Section */
        .portal-access {
          display: flex;
          align-items: center;
        }

        .access-card {
          background: var(--portal-card);
          border-radius: 40px;
          padding: 64px;
          width: 100%;
          border: 1px solid var(--portal-border);
          position: relative;
        }

        .access-header {
          margin-bottom: 48px;
        }

        .access-label {
          display: flex;
          align-items: center;
          gap: 12px;
          font-size: 12px;
          font-weight: 700;
          color: var(--portal-accent);
          letter-spacing: 2px;
          margin-bottom: 16px;
        }

        .label-line {
          width: 24px;
          height: 2px;
          background: var(--portal-accent);
        }

        .access-title {
          font-family: 'Outfit', sans-serif;
          font-size: 48px;
          font-weight: 800;
          margin-bottom: 8px;
        }

        .access-subtitle {
          color: var(--portal-gray);
          font-size: 16px;
        }

        /* Form Styles */
        .access-form {
          display: flex;
          flex-direction: column;
          gap: 24px;
        }

        .portal-input-group {
          display: flex;
          flex-direction: column;
          gap: 6px;
          border-bottom: 2px solid var(--portal-border);
          padding-bottom: 8px;
          transition: all 0.3s ease;
        }

        .portal-input-group:focus-within {
          border-bottom-color: var(--portal-accent);
        }

        .portal-label {
          font-size: 11px;
          font-weight: 700;
          color: var(--portal-gray);
          letter-spacing: 1px;
        }

        .portal-input-wrapper {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .portal-input {
          flex: 1;
          background: transparent;
          border: none;
          color: white;
          font-size: 16px;
          font-weight: 600;
          outline: none;
          padding: 2px 0;
        }

        .portal-input:focus {
          outline: none;
          box-shadow: none;
        }

        .portal-input::placeholder {
          color: #2a3535;
        }

        .portal-input-icon {
          width: 18px;
          height: 18px;
          color: var(--portal-gray);
          opacity: 0.5;
        }

        .portal-input-group:focus-within .portal-input-icon {
          color: var(--portal-accent);
          opacity: 1;
        }

        .portal-submit-btn {
          margin-top: 24px;
          background: white;
          color: black;
          border: none;
          padding: 20px;
          border-radius: 20px;
          font-weight: 800;
          font-size: 16px;
          display: flex;
          justify-content: space-between;
          align-items: center;
          cursor: pointer;
          transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
          font-family: 'Outfit', sans-serif;
        }

        .portal-submit-btn:hover:not(:disabled) {
          transform: scale(1.02);
          box-shadow: 0 0 30px rgba(0, 242, 159, 0.3);
          background: var(--portal-accent);
        }

        .portal-submit-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .btn-arrow {
          width: 24px;
          height: 24px;
        }

        /* Footer / Carousel */
        .access-footer {
          margin-top: 32px;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 20px;
        }

        .carousel-dots {
          display: flex;
          gap: 12px;
        }

        .dot {
          width: 6px;
          height: 6px;
          background: var(--portal-border);
          border-radius: 50%;
        }

        .dot.active {
          background: var(--portal-accent);
          box-shadow: 0 0 10px var(--portal-accent);
        }

        .register-redirect {
          background: transparent;
          border: none;
          color: var(--portal-gray);
          font-size: 14px;
          cursor: pointer;
          text-decoration: underline;
        }

        .register-redirect:hover {
          color: white;
        }

        /* Alerts */
        .portal-alert {
          padding: 14px;
          border-radius: 12px;
          font-size: 13px;
          font-weight: 600;
          margin-bottom: 20px;
          text-align: center;
        }

        .portal-alert.error {
          background: rgba(255, 50, 50, 0.1);
          color: #ff5050;
          border: 1px solid rgba(255, 50, 50, 0.2);
        }

        /* Animations */
        .animate-fade-in {
          animation: fadeIn 0.8s ease-out forwards;
        }

        .animate-slide-up {
          opacity: 0;
          animation: slideUp 0.8s cubic-bezier(0.165, 0.84, 0.44, 1) forwards;
        }

        .animate-shake {
          animation: shake 0.5s cubic-bezier(.36,.07,.19,.97) both;
        }

        .delay-1 { animation-delay: 0.1s; }
        .delay-2 { animation-delay: 0.2s; }
        .delay-3 { animation-delay: 0.3s; }
        .delay-4 { animation-delay: 0.4s; }
        .delay-5 { animation-delay: 0.5s; }
        .delay-6 { animation-delay: 0.6s; }
        .delay-7 { animation-delay: 0.7s; }

        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateY(30px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes shake {
          10%, 90% { transform: translate3d(-1px, 0, 0); }
          20%, 80% { transform: translate3d(2px, 0, 0); }
          30%, 50%, 70% { transform: translate3d(-4px, 0, 0); }
          40%, 60% { transform: translate3d(4px, 0, 0); }
        }

        /* Responsive */
        @media (max-width: 1024px) {
          .portal-container {
            grid-template-columns: 1fr;
          }
          .hero-image-container {
            height: 350px;
          }
        }

        @media (max-width: 768px) {
          .portal-header {
            padding: 24px;
          }
          .portal-container {
            padding: 0 24px 24px;
          }
          .access-card {
            padding: 32px;
          }
          .hero-title {
            font-size: 40px;
          }
          .hero-overlay-content {
            left: 24px;
            bottom: 24px;
          }
        }
      `}</style>
    </div>
  );
};

export default Register;
