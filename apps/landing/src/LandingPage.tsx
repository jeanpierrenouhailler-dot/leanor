import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  Code2,
  Copy,
  GitBranch,
  Menu,
  ShieldCheck,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';

const GITHUB_URL = 'https://github.com/jeanpierrenouhailler-dot/leanor';
const RELEASE_URL = `${GITHUB_URL}/releases/tag/v0.3.2`;

const TUTORIAL_VIDEO_ID = 'CS5uGDH4ggM';
const TUTORIAL_WATCH_URL = `https://www.youtube.com/watch?v=${TUTORIAL_VIDEO_ID}`;

const tutorialChapters = [
  { time: '00:00', seconds: 0, title: 'Introduction' },
  { time: '00:17', seconds: 17, title: 'Découvrir l’application' },
  { time: '02:36', seconds: 156, title: 'Vérifier une preuve avec Lean' },
  { time: '03:13', seconds: 193, title: 'Lire la preuve pas à pas' },
  { time: '04:23', seconds: 263, title: 'Explorer le parcours de validation' },
  { time: '05:50', seconds: 350, title: 'Interpréter les résultats' },
  { time: '06:27', seconds: 387, title: 'Continuer à apprendre' },
  { time: '07:18', seconds: 438, title: 'Ressources complémentaires' },
  { time: '08:48', seconds: 528, title: 'À retenir' },
  { time: '09:40', seconds: 580, title: 'Conclusion' },
];

const INSTALL_COMMAND = 'curl -fsSL https://leanor.swinux.ch/install.sh | sh';

const installPlatforms = [
  { name: 'Debian / Ubuntu', detail: 'amd64 · paquet .deb installé avec apt', available: true },
  { name: 'macOS', detail: 'reconnu par le script, paquet à venir', available: false },
  {
    name: 'Windows',
    detail: 'reconnu dans Git Bash, paquet à venir · WSL : comme Ubuntu',
    available: false,
  },
];

function InstallCommand() {
  const [status, setStatus] = useState<'idle' | 'copied' | 'selected'>('idle');
  const codeRef = useRef<HTMLElement>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(INSTALL_COMMAND);
      setStatus('copied');
    } catch {
      // Clipboard refused (permissions, insecure context): select the command instead.
      const code = codeRef.current;
      const selection = window.getSelection();
      if (code && selection) {
        const range = document.createRange();
        range.selectNodeContents(code);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      setStatus('selected');
    }
    window.setTimeout(() => setStatus('idle'), 4000);
  }

  const copied = status === 'copied';

  return (
    <div className="install-terminal">
      <div className="install-terminal-bar">
        <span className="install-terminal-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
        <span className="install-terminal-title">
          <Terminal size={13} aria-hidden="true" /> Terminal
        </span>
      </div>
      <div className="install-terminal-body">
        <code>
          <span className="install-prompt" aria-hidden="true">
            ${' '}
          </span>
          <span ref={codeRef}>{INSTALL_COMMAND}</span>
        </code>
        <button type="button" className="install-copy" onClick={copy}>
          {copied ? (
            <>
              <Check size={14} aria-hidden="true" /> Copié
            </>
          ) : (
            <>
              <Copy size={14} aria-hidden="true" /> Copier
            </>
          )}
        </button>
      </div>
      <p className="install-terminal-status" role="status">
        {status === 'copied' && 'Commande copiée dans le presse-papiers.'}
        {status === 'selected' && 'Commande sélectionnée : copiez-la avec Ctrl+C (⌘C sur Mac).'}
      </p>
    </div>
  );
}

const navigation = [
  { label: 'Présentation', href: '#presentation' },
  { label: 'Fonctionnalités', href: '#fonctionnalites' },
  { label: 'Tutoriel', href: '#tutoriel' },
  { label: 'Fonctionnement', href: '#fonctionnement' },
  { label: 'Avantages', href: '#avantages' },
  { label: 'Installer', href: '#installer' },
  { label: 'FAQ', href: '#faq' },
];

function useSectionReveal() {
  useEffect(() => {
    const sections = document.querySelectorAll<HTMLElement>('[data-reveal]');
    if (!('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -32px 0px' },
    );

    sections.forEach((section) => {
      section.classList.add('reveal-ready');
      observer.observe(section);
    });

    return () => observer.disconnect();
  }, []);
}

function Screenshot({
  src,
  alt,
  caption,
  className = '',
  priority = false,
  width = 1280,
  height = 800,
}: {
  src: string;
  alt: string;
  caption: string;
  className?: string;
  priority?: boolean;
  width?: number;
  height?: number;
}) {
  return (
    <figure className={`screenshot ${className}`}>
      <a
        className="screenshot-image-link"
        href={src}
        target="_blank"
        rel="noreferrer"
        aria-label={`Agrandir la capture : ${caption}`}
      >
        <img
          src={src}
          alt={alt}
          width={width}
          height={height}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
        />
        <span className="screenshot-expand" aria-hidden="true">
          <ArrowUpRight size={17} />
        </span>
      </a>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

function Brand({ footer = false }: { footer?: boolean }) {
  return (
    <a
      className={`brand${footer ? ' brand-footer' : ''}`}
      href="#top"
      aria-label="LEANOR — accueil"
    >
      <span className="brand-mark">
        <img src="/favicon.png" alt="" width="34" height="34" />
      </span>
      <span className="brand-word">LEANOR</span>
    </a>
  );
}

export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  useSectionReveal();

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  return (
    <>
      <a className="skip-link" href="#main">
        Passer au contenu
      </a>
      <header className="site-header" id="top">
        <div className="header-inner">
          <Brand />
          <button
            className="menu-toggle"
            type="button"
            aria-label={menuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={menuOpen}
            aria-controls="primary-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
          <nav
            className={`primary-navigation${menuOpen ? ' navigation-open' : ''}`}
            id="primary-navigation"
            aria-label="Navigation principale"
          >
            {navigation.map((item) => (
              <a key={item.href} href={item.href} onClick={closeMenu}>
                {item.label}
              </a>
            ))}
            <a className="nav-cta" href={RELEASE_URL} target="_blank" rel="noreferrer">
              Découvrir LEANOR <ArrowUpRight size={15} aria-hidden="true" />
            </a>
          </nav>
        </div>
      </header>

      <main id="main">
        <section className="hero section-shell" id="presentation">
          <div className="hero-copy">
            <p className="eyebrow">
              <span className="eyebrow-dot" /> L'ATELIER DES PREUVES FORMELLES
            </p>
            <h1>
              Les preuves
              <br />
              Lean, <em>lisibles.</em>
            </h1>
            <p className="hero-lede">
              Leanor ouvre une fenêtre sur le raisonnement de Lean 4 : les objectifs, les étapes et
              ce que le noyau a réellement confirmé.
            </p>
            <div className="hero-actions">
              <a
                className="button button-primary"
                href={RELEASE_URL}
                target="_blank"
                rel="noreferrer"
              >
                Découvrir LEANOR <ArrowUpRight size={17} aria-hidden="true" />
              </a>
              <a className="button button-quiet" href="#fonctionnalites">
                Explorer les fonctionnalités <ArrowDown size={16} aria-hidden="true" />
              </a>
            </div>
            <p className="release-note">
              Version 0.3.2 <span aria-hidden="true">·</span> paquet Debian / Ubuntu, amd64
            </p>
            <div className="hero-principle">
              <ShieldCheck size={18} aria-hidden="true" />
              <span>
                <strong>Lean reste l'arbitre.</strong> Leanor rend ses réponses visibles.
              </span>
            </div>
          </div>

          <div className="hero-visual" data-reveal>
            <div className="visual-overline">
              <span>ÉCRAN RÉEL DE L'APPLICATION</span>
              <span className="visual-version">LEAN VISUAL LAB · 0.3</span>
            </div>
            <Screenshot
              src="/screenshots/validation-dashboard.jpg"
              alt="Explorateur Lean Visual Lab : cockpit de preuve, verdict du noyau et pipeline de validation."
              caption="Le cockpit de preuve — une capture réelle de Lean Visual Lab."
              className="hero-shot"
              priority
            />
            <div className="visual-footnote">
              <span className="footnote-line" />
              <span>Du texte de preuve aux réponses observées par Lean.</span>
            </div>
          </div>
          <div className="hero-index" aria-hidden="true">
            01 / 09
          </div>
        </section>

        <section className="thesis-section" data-reveal>
          <div className="section-shell thesis-grid">
            <p className="eyebrow eyebrow-light">
              <span className="eyebrow-dot" /> POURQUOI LEANOR
            </p>
            <div className="thesis-copy">
              <h2>Un résultat ne raconte pas tout le chemin.</h2>
              <p>
                Une preuve formelle se construit par étapes : des objectifs apparaissent, des
                tactiques les transforment, et Lean répond. Leanor rassemble ces informations dans
                une lecture que l'on peut suivre — sans confondre observation, déduction et preuve.
              </p>
              <div className="truth-line">
                <span className="truth-mark">
                  <Check size={14} />
                </span>
                <span>
                  La confirmation formelle appartient au noyau de Lean, jamais à l'interface.
                </span>
              </div>
            </div>
            <div
              className="thesis-aside"
              aria-label="Trois niveaux d'information présentés distinctement"
            >
              <div>
                <span className="aside-index">01</span>
                <span>Ce que Lean a répondu</span>
                <span className="aside-type">OBSERVÉ</span>
              </div>
              <div>
                <span className="aside-index">02</span>
                <span>Ce que l'app en déduit</span>
                <span className="aside-type">DÉDUIT</span>
              </div>
              <div>
                <span className="aside-index">03</span>
                <span>Ce que le noyau confirme</span>
                <span className="aside-type aside-kernel">NOYAU</span>
              </div>
            </div>
          </div>
        </section>

        <section className="features section-shell section-space" id="fonctionnalites">
          <div className="section-heading" data-reveal>
            <p className="eyebrow">
              <span className="eyebrow-dot" /> VOIR CLAIR DANS LA PREUVE
            </p>
            <h2>Chaque étape a son contexte.</h2>
            <p>Des informations rapportées par Lean, organisées pour comprendre ce qui se passe.</p>
          </div>

          <article className="feature-row feature-row-first" data-reveal>
            <div className="feature-copy">
              <span className="feature-index">
                01 <span>/ EXPLORER</span>
              </span>
              <h3>Le verdict, et le chemin qui y mène.</h3>
              <p>
                Suivez le pipeline de validation, les objectifs et les tactiques. Le cockpit situe
                chaque déclaration, distingue les étapes en attente de celles que Lean a terminées,
                et réserve le vert à la confirmation du noyau.
              </p>
              <a className="text-link" href="#interface">
                Voir l'interface <ArrowRight size={16} aria-hidden="true" />
              </a>
            </div>
            <Screenshot
              src="/screenshots/validation-dashboard.jpg"
              alt="Capture réelle du cockpit de preuve : verdict « Validé par le noyau », étapes de validation, évolution des objectifs et tactiques."
              caption="Cockpit de preuve · la confirmation du noyau est explicitement identifiée."
              className="feature-shot feature-shot-dashboard"
            />
          </article>

          <article className="feature-row feature-row-reverse" data-reveal>
            <div className="feature-copy">
              <span className="feature-index">
                02 <span>/ RELIER</span>
              </span>
              <h3>Comprendre ce qu'une déclaration utilise.</h3>
              <p>
                Explorez les dépendances, les axiomes atteints et la chronologie de la session.
                Chaque vue garde son périmètre : une déclaration, un fichier ou un projet analysé.
              </p>
              <p className="feature-caveat">
                Lean ne fournit pas toutes les dépendances transitives ; l'application le signale au
                lieu de les inventer.
              </p>
            </div>
            <Screenshot
              src="/screenshots/dependencies-timeline.jpg"
              alt="Capture réelle de la carte des dépendances d'une preuve Lean, suivie de sa chronologie."
              caption="Dépendances et événements observés, dans le même écran."
              className="feature-shot feature-shot-dependencies"
            />
          </article>

          <article className="feature-row feature-row-learning" data-reveal>
            <div className="feature-copy">
              <span className="feature-index">
                03 <span>/ APPRENDRE</span>
              </span>
              <h3>Un outil d'exploration, aussi pour apprendre.</h3>
              <p>
                Un tutoriel progressif, des guides et une aide contextuelle accompagnent la
                découverte de Lean 4. Les niveaux de détail s'adaptent à l'expérience ;
                l'application propose aussi une bibliothèque Mathlib.
              </p>
              <a className="text-link" href="#faq">
                Comprendre les prérequis <ArrowRight size={16} aria-hidden="true" />
              </a>
            </div>
            <div className="learning-note">
              <div className="learning-note-head">
                <BookOpen size={19} aria-hidden="true" />
                <span>FONDAMENTAUX DE LEAN</span>
              </div>
              <p>
                Un parcours écrit progressif, des exemples et des exercices autour de Lean 4 et
                Mathlib.
              </p>
              <div className="learning-note-bottom">
                <span className="mono-chip">Découverte → Expert</span>
                <span className="learning-line" />
                <span className="learning-arrow" aria-hidden="true">
                  ↗
                </span>
              </div>
              <span className="learning-note-caption">CONTENU INTÉGRÉ À L'APPLICATION</span>
            </div>
          </article>
        </section>

        <section className="interface-section" id="interface">
          <div className="section-shell interface-inner">
            <div className="section-heading interface-heading" data-reveal>
              <p className="eyebrow eyebrow-light">
                <span className="eyebrow-dot" /> DANS L'APPLICATION
              </p>
              <h2>Le détail, sans perdre la vue d'ensemble.</h2>
              <p>
                Quelques écrans réels de Lean Visual Lab. Sélectionnez une image pour l'agrandir.
              </p>
            </div>
            <div className="gallery-grid" data-reveal>
              <Screenshot
                src="/screenshots/validation-dashboard.jpg"
                alt="Vue bureau du cockpit de validation, du verdict jusqu'à la chronologie et aux graphiques."
                caption="01 — Cockpit · pipeline, buts et tactiques"
                className="gallery-main"
              />
              <Screenshot
                src="/screenshots/mobile-chronology.jpg"
                alt="Vue mobile sombre de la chronologie d'une preuve et de la synthèse du projet."
                caption="02 — Mobile · chronologie et synthèse"
                className="gallery-mobile"
                width={469}
                height={1015}
              />
            </div>
            <p className="gallery-note">
              <span className="gallery-note-rule" /> Captures réalisées sur l'application —
              interface en français et en anglais.
            </p>
          </div>
        </section>

        <section className="video-section section-shell section-space" id="tutoriel">
          <div className="section-heading" data-reveal>
            <p className="eyebrow">
              <span className="eyebrow-dot" /> TUTORIEL VIDÉO
            </p>
            <h2>Dix minutes pour suivre une preuve avec Lean.</h2>
            <p>
              Du projet de démonstration jusqu'au cockpit de validation : un parcours commenté en
              français, sous-titré, réalisé sur l'application avec le vrai moteur Lean 4.
            </p>
          </div>
          <div className="video-layout" data-reveal>
            <div className="video-frame">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${TUTORIAL_VIDEO_ID}`}
                title="Tutoriel LEANOR : vérifier et explorer une preuve Lean 4"
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
            <div className="video-chapters">
              <p className="video-chapters-title">Chapitres</p>
              <ol>
                {tutorialChapters.map((chapter) => (
                  <li key={chapter.seconds}>
                    <a
                      href={`${TUTORIAL_WATCH_URL}&t=${chapter.seconds}s`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <span className="video-chapter-time">{chapter.time}</span>
                      {chapter.title}
                    </a>
                  </li>
                ))}
              </ol>
              <a
                className="video-chapters-link"
                href={TUTORIAL_WATCH_URL}
                target="_blank"
                rel="noreferrer"
              >
                Regarder sur YouTube <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>

        <section className="how-section section-shell section-space" id="fonctionnement">
          <div className="how-intro" data-reveal>
            <p className="eyebrow">
              <span className="eyebrow-dot" /> COMMENT ÇA MARCHE
            </p>
            <h2>
              Trois étapes.
              <br />
              <em>Un seul arbitre.</em>
            </h2>
            <p>Leanor observe le travail de Lean et rend ses réponses plus faciles à explorer.</p>
          </div>
          <div className="steps-list">
            <article className="step" data-reveal>
              <span className="step-number">01</span>
              <div className="step-icon">
                <Code2 size={19} aria-hidden="true" />
              </div>
              <div>
                <h3>Ouvrez un projet Lean.</h3>
                <p>
                  Choisissez le projet et le fichier que vous voulez explorer dans votre espace de
                  travail.
                </p>
              </div>
            </article>
            <article className="step" data-reveal>
              <span className="step-number">02</span>
              <div className="step-icon">
                <GitBranch size={19} aria-hidden="true" />
              </div>
              <div>
                <h3>Connectez Lean, puis synchronisez.</h3>
                <p>
                  Le moteur analyse le document. Ses réponses et diagnostics alimentent l'interface.
                </p>
              </div>
            </article>
            <article className="step" data-reveal>
              <span className="step-number">03</span>
              <div className="step-icon">
                <ShieldCheck size={19} aria-hidden="true" />
              </div>
              <div>
                <h3>Explorez les preuves et leur statut.</h3>
                <p>
                  Parcourez les buts, le pipeline et les dépendances ; seul Lean peut confirmer la
                  preuve.
                </p>
              </div>
            </article>
          </div>
        </section>

        <section className="advantages-section" id="avantages">
          <div className="section-shell advantages-inner">
            <div className="advantages-heading" data-reveal>
              <p className="eyebrow">
                <span className="eyebrow-dot" /> CE QUI COMPTE
              </p>
              <h2>La clarté fait partie de la rigueur.</h2>
              <p>Des choix de conception ancrés dans le fonctionnement réel de Leanor.</p>
            </div>
            <div className="advantage-list">
              <article className="advantage-item" data-reveal>
                <span className="advantage-symbol">
                  <ShieldCheck size={20} aria-hidden="true" />
                </span>
                <div>
                  <h3>Les sources restent visibles.</h3>
                  <p>
                    Réponses de Lean, éléments reconstruits et propositions d'IA ne sont pas
                    confondus.
                  </p>
                </div>
                <span className="advantage-number">01</span>
              </article>
              <article className="advantage-item" data-reveal>
                <span className="advantage-symbol">
                  <GitBranch size={20} aria-hidden="true" />
                </span>
                <div>
                  <h3>Le détail suit votre question.</h3>
                  <p>
                    Commencez par une synthèse, puis ouvrez les cartes, branches et étapes qui vous
                    intéressent.
                  </p>
                </div>
                <span className="advantage-number">02</span>
              </article>
              <article className="advantage-item" data-reveal>
                <span className="advantage-symbol">
                  <Sparkles size={20} aria-hidden="true" />
                </span>
                <div>
                  <h3>Apprendre et examiner, dans le même outil.</h3>
                  <p>
                    Tutoriel, guides, bibliothèque Mathlib et explorateur partagent la même
                    interface.
                  </p>
                </div>
                <span className="advantage-number">03</span>
              </article>
            </div>
          </div>
        </section>

        <section className="install-section section-shell section-space" id="installer">
          <div className="section-heading" data-reveal>
            <p className="eyebrow">
              <span className="eyebrow-dot" /> INSTALLER
            </p>
            <h2>Une seule commande, sur chaque système.</h2>
            <p>
              Le script reconnaît votre système, télécharge le paquet de la dernière version publiée
              sur GitHub, vérifie son empreinte SHA-256, puis l'installe.
            </p>
          </div>
          <div className="install-layout" data-reveal>
            <div>
              <InstallCommand />
              <p className="install-note">
                Vous pouvez{' '}
                <a href="/install.sh" target="_blank" rel="noreferrer">
                  lire le script
                </a>{' '}
                avant de l'exécuter. Pour une version précise : <code>LEANOR_VERSION=v0.3.2</code> ;
                pour simuler sans rien installer : <code>LEANOR_DRY_RUN=1</code>, placés devant{' '}
                <code>sh</code>.
              </p>
            </div>
            <ul className="install-platforms">
              {installPlatforms.map((platform) => (
                <li key={platform.name}>
                  <span
                    className={`install-badge${platform.available ? ' install-badge-ready' : ''}`}
                  >
                    {platform.available ? 'Disponible' : 'À venir'}
                  </span>
                  <span className="install-platform-name">{platform.name}</span>
                  <span className="install-platform-detail">{platform.detail}</span>
                </li>
              ))}
              <li className="install-requirements">
                L'application a aussi besoin de <b>Node.js 22+</b> et de <b>Lean 4</b> (Elan) ; le
                script indique ce qui manque.
              </li>
            </ul>
          </div>
        </section>

        <section className="faq-section section-shell section-space" id="faq">
          <div className="faq-intro" data-reveal>
            <p className="eyebrow">
              <span className="eyebrow-dot" /> AVANT DE COMMENCER
            </p>
            <h2>Questions utiles.</h2>
            <p>Ce que Leanor fait — et ce qu'il ne prétend pas faire.</p>
          </div>
          <div className="faq-list" data-reveal>
            <details>
              <summary>Leanor est-il un assistant qui prouve à ma place ?</summary>
              <p>
                Non. Leanor aide à lire et explorer les preuves. Le vrai moteur Lean 4 traite le
                document et son noyau reste l'autorité de validation. L'assistant IA facultatif ne
                fournit que des propositions pédagogiques, jamais des preuves vérifiées.
              </p>
            </details>
            <details>
              <summary>À qui s'adresse l'application ?</summary>
              <p>
                Aux personnes qui apprennent Lean 4, explorent Mathlib ou veulent suivre les
                objectifs, dépendances et étapes de validation de leurs projets Lean.
              </p>
            </details>
            <details>
              <summary>Faut-il installer Lean 4 ?</summary>
              <p>
                Pour analyser et vérifier des preuves, oui : Lean 4, Elan et Lake doivent être
                installés localement. L'interface et ses contenus d'apprentissage peuvent être
                consultés sans session Lean, mais l'analyse réelle requiert le moteur.
              </p>
            </details>
            <details>
              <summary>Peut-on télécharger ou essayer Leanor en ligne ?</summary>
              <p>
                La version 0.3.2 publiée propose un paquet Debian/Ubuntu amd64, installable en une
                commande (voir « Installer »). Il n'y a pas encore de paquet Windows ou macOS ni de
                démo hébergée.
              </p>
            </details>
            <details>
              <summary>Quelles technologies et quelle licence ?</summary>
              <p>
                L'interface utilise React, TypeScript et Vite ; le bridge local est en Node.js et
                l'application de bureau utilise Tauri 2. Le dépôt est sous licence MIT.
              </p>
            </details>
          </div>
        </section>

        <section className="closing-section" id="decouvrir">
          <div className="section-shell closing-inner" data-reveal>
            <div className="closing-copy">
              <p className="eyebrow eyebrow-light">
                <span className="eyebrow-dot" /> À VOUS DE VOIR
              </p>
              <h2>
                Regardez une preuve
                <br />
                prendre forme.
              </h2>
              <p>Découvrez Lean Visual Lab, explorez le code et suivez le projet à la source.</p>
            </div>
            <div className="closing-actions">
              <a
                className="button button-light"
                href={RELEASE_URL}
                target="_blank"
                rel="noreferrer"
              >
                Voir la version 0.3.2 <ArrowUpRight size={17} aria-hidden="true" />
              </a>
              <a className="closing-github" href={GITHUB_URL} target="_blank" rel="noreferrer">
                <Code2 size={17} aria-hidden="true" /> Parcourir le dépôt GitHub
              </a>
              <span className="closing-platform">DEBIAN / UBUNTU · AMD64</span>
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="section-shell footer-inner">
          <div className="footer-brand-block">
            <Brand footer />
            <p>Une fenêtre claire sur les preuves formelles Lean 4.</p>
          </div>
          <nav className="footer-nav" aria-label="Navigation de pied de page">
            {navigation.map((item) => (
              <a key={item.href} href={item.href}>
                {item.label}
              </a>
            ))}
            <a href={GITHUB_URL} target="_blank" rel="noreferrer">
              GitHub <ArrowUpRight size={13} />
            </a>
          </nav>
          <p className="copyright">
            © {new Date().getFullYear()} LEANOR <span>·</span> Projet open source sous licence MIT
          </p>
          <p className="footer-note">
            Lean Visual Lab est le nom actuellement affiché dans l'application.
          </p>
        </div>
      </footer>
    </>
  );
}
