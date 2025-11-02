<script lang="ts">
  // Feature cards data
  const features = [
    {
      title: "Crafting Calculator",
      description:
        "Plan complex recipes with our intuitive tree-based calculator that shows exact resource requirements",
      icon: "📊",
    },
    {
      title: "Multi-Recipe Support",
      description:
        "Calculate requirements for multiple crafts simultaneously and see combined resource needs",
      icon: "🧪",
    },
    {
      title: "Recipe Variations",
      description:
        "Compare different crafting paths to find the most efficient resource usage",
      icon: "🔄",
    },
    {
      title: "Material Tracking",
      description:
        "See total resources needed across all your current crafts in one place",
      icon: "📦",
    },
  ];

  // Testimonials
  const testimonials = [
    { text: "A good tool right ?", author: "sizooo 😉" },
    { text: "Nothing for now :/", author: "PlayerName" },
    { text: "Nothing for now :/", author: "PlayerName" },
  ];

  let supporterCount = 3;
  let donationProgress = 100;
</script>

<!-- Header (same structure/feel as calculator) -->
<header class="app-header">
  <div class="header-content">
    <h1>
      <img src="/images/Logo.png" alt="Logo" class="site-logo" />
      BitcraftTools <span class="version">v1</span>
    </h1>

    <div class="header-actions">
      <button class="btn secondary" disabled aria-disabled="true">Home</button>
      <a href="/calculator" class="btn secondary" title="Open the calculator"
        >BitcraftTool</a
      >
    </div>

    <div class="kofi-header-widget">
      <a
        href="https://ko-fi.com/sizooo"
        target="_blank"
        rel="noopener"
        class="kofi-btn"
        title="Support me on Ko-fi"
      >
        <img
          src="https://storage.ko-fi.com/cdn/cup-border.png"
          alt="Buy Me a Coffee at ko-fi.com"
          class="kofi-cup"
        />
        <span>Support me</span>
      </a>
      <a
        href="https://discord.gg/TwHEMQNdX8"
        target="_blank"
        rel="noopener"
        class="discord-btn"
        title="Join our Discord"
      >
        <img src="/images/discord.png" alt="Discord" class="discord-icon" />
        <span>Discord</span>
      </a>
    </div>
  </div>
</header>

<div class="app-container">
  <main class="main-panel home">
    <!-- Hero -->
    <section class="hero card">
      <div class="hero-content">
        <h1>Your Ultimate <span>Bitcraft Online</span> Companion</h1>
        <p class="subtitle">
          Plan, calculate, and optimize your crafting journey
        </p>
        <div class="cta-buttons">
          <a href="/calculator" class="btn primary">Start Crafting Now</a>
          <a href="#support" class="btn ghost">Support the Project</a>
        </div>
      </div>

      <div class="hero-image">
        <div class="craft-visual card">
          <div class="item-circle main">
            <div class="icon">⚒️</div>
            <div class="label">Starter Tools</div>
          </div>
          <div class="connector v"></div>
          <div class="item-circle material top">
            <div class="icon">🪵</div>
            <div class="label">Wood</div>
          </div>
          <div class="connector h"></div>
          <div class="item-circle material right">
            <div class="icon">🪨</div>
            <div class="label">Stone</div>
          </div>
          <div class="connector v bottom"></div>
          <div class="item-circle material bottom">
            <div class="icon">🧵</div>
            <div class="label">Fiber</div>
          </div>
        </div>
      </div>
    </section>

    <!-- Discord Invite -->
    <div class="discord-invite card">
      <span class="discord-emoji"
        ><img src="/images/discord.png" alt="discord-logo"
      /></span>
      <span>
        Join our
        <a
          href="https://discord.gg/TwHEMQNdX8"
          target="_blank"
          rel="noopener"
          class="discord-link"
          >Discord server</a
        >
        to report bugs, suggest features, or chat with the community!
      </span>
    </div>

    <!-- Features -->
    <section class="features card">
      <div class="section-head">
        <h2>Powerful Tools for Your Adventure</h2>
        <p class="section-subtitle">
          Everything you need to master Bitcraft's complex crafting system
        </p>
      </div>

      <div class="feature-grid">
        {#each features as feature}
          <div class="feature-card card">
            <div class="feature-icon">{feature.icon}</div>
            <h3>{feature.title}</h3>
            <p>{feature.description}</p>
          </div>
        {/each}
      </div>
    </section>

    <!-- About -->
    <section class="about card">
      <div class="about-content">
        <h2>Built With Passion</h2>
        <p>
          BitcraftTools was created by sizooo, a solo developer from France who
          fell in love with Bitcraft's unique crafting system.
        </p>

        <div class="personal-note card">
          <p>
            As a disabled developer living on a limited income, creating this
            tool has been both a passion project and a significant challenge.
            Your support helps me continue development and eventually purchase
            the game at launch.
          </p>
          <div class="signature">- sizooo, Creator</div>
        </div>
      </div>

      <div class="about-image">
        <div class="pixel-art"></div>
      </div>
    </section>

    <!-- Support -->
    <section id="support" class="support card">
      <div class="support-header">
        <h2>Support the Project</h2>
        <p>Help keep BitcraftTools free and accessible for all players</p>
        <p>and help me buying the game :)</p>
      </div>

      <div class="donation-goal card">
        <div class="goal-info">
          <div class="goal-text">
            <span class="highlight">{donationProgress}%</span> of monthly goal
            ($30/$10)
          </div>
          <div class="supporters">
            <span class="highlight">{supporterCount}</span> supporters
          </div>
        </div>
        <div class="progress-bar">
          <div
            class="progress-fill"
            style={`width: ${donationProgress}%`}
          ></div>
        </div>
      </div>

      <div class="donation-options">
        <div class="donation-card card">
          <div class="donation-tier">Buy me a coffee ☕</div>
          <div class="donation-amount">$1</div>
          <div class="perk-message">Support BitcraftTools development</div>
          <a
            href="https://ko-fi.com/sizooo"
            target="_blank"
            rel="noopener"
            class="donate-btn btn primary"
            >Support</a
          >
        </div>

        <div class="donation-card card featured">
          <div class="donation-tier">Support the development 🛠️</div>
          <div class="donation-amount">$3</div>
          <div class="perk-message">Help keep the tool free for everyone</div>
          <a
            href="https://ko-fi.com/sizooo"
            target="_blank"
            rel="noopener"
            class="donate-btn btn primary"
            >Support</a
          >
        </div>

        <div class="donation-card card">
          <div class="donation-tier">Help me buy the game 🎮</div>
          <div class="donation-amount">$10</div>
          <div class="perk-message">Show extra support for the creator</div>
          <a
            href="https://ko-fi.com/sizooo"
            target="_blank"
            rel="noopener"
            class="donate-btn btn primary"
            >Support</a
          >
        </div>
      </div>
    </section>

    <!-- Testimonials -->
    <section class="testimonials card">
      <h2>What Players Say</h2>
      <div class="testimonial-grid">
        {#each testimonials as t}
          <div class="testimonial-card card">
            <div class="quote">"</div>
            <p>{t.text}</p>
            <div class="author">- {t.author}</div>
          </div>
        {/each}
      </div>
    </section>

    <!-- Final CTA -->
    <section class="final-cta card">
      <h2>Ready to Enhance Your Bitcraft Experience?</h2>
      <div class="cta-buttons">
        <a href="/calculator" class="btn primary">Start Crafting Now</a>
        <a href="#support" class="btn ghost">Support the Project</a>
      </div>
    </section>
  </main>
</div>

<footer class="site-footer">
  <div class="footer-content">
    <span>
      <strong>Unofficial Tool Disclaimer:</strong> This tool is a fan-made
      project and is not affiliated with, endorsed by, or supported by
      Clockwork Labs, the developers of BitCraft Online. All BitCraft Online
      trademarks and assets belong to their respective owners.
    </span>
  </div>
</footer>

<style>

  @keyframes skel {
    0% { background-position: 100% 0; }
    100% { background-position: 0 0; }
  }

  /* Theme tokens matching calculator */
  :global(*) { box-sizing: border-box; margin: 0; padding: 0; font-family: "Segoe UI", Roboto, "Helvetica Neue", sans-serif; }
  :root { --divider:#23242b; --muted:#aab2c7; --card:#23242a; --card-border:#2b3146; }

  .card { background: var(--card); border: 1px solid var(--card-border); border-radius: 12px; }

  .btn {
    display: inline-flex;
    align-items: center;
    gap: .5rem;
    padding: .6rem 1.1rem;
    border-radius: 8px;
    border: 1px solid transparent;
    background: #2a2d3b;
    color: #e0e0e0;
    cursor: pointer;
    transition: .18s ease;
    text-decoration: none;
  }
  .btn:hover { filter: brightness(1.05); transform: translateY(-1px); }
  .btn:focus-visible { outline: 2px solid #3b82f6; outline-offset: 2px; }
  .btn.ghost { background: transparent; border-color:#2b3146; }
  .btn.ghost:hover { background:#232842; border-color:#36406a; }
  .btn.primary {
    background: linear-gradient(135deg, #2c5282, #3182ce);
    color: #fff;
    border: 1px solid #2a314b;
    box-shadow: 0 2px 10px rgba(0,0,0,.18);
  }
  .btn.primary:hover { filter: none; transform: translateY(-1px); }

  .app-container { min-height: 100vh; background:#1a1b20; color:#e0e0e0; }
  .main-panel.home { max-width: 1200px; margin: 0 auto; padding: 1rem; display: flex; flex-direction: column; gap: 1.2rem; }

  /* Header (same as calculator) */
  .app-header { position: sticky; top:0; z-index: 1000; backdrop-filter: blur(8px); background: rgba(20,22,29,.85); border-bottom: 1px solid var(--divider); }
  .header-content { max-width: 1200px; margin: 0 auto; padding: .8rem 1rem; display:flex; align-items:center; justify-content:space-between; }
  .app-header h1 { display:flex; align-items:center; gap:.6rem; font-size:1.35rem; color:#e9dfc4; }
  .version { font-size:.95rem; color: var(--muted); }
  .header-actions { display:flex; gap:.8rem; }
  .site-logo { height: 40px; border-radius: 10px; }

  /* Ko-fi / Discord (header widget) */
  .kofi-header-widget { position: absolute; top: 1.2rem; right: 2.2rem; z-index: 100; display:flex; align-items:center; gap:.7rem; }
  .kofi-btn, .discord-btn {
    display:flex; align-items:center; gap:.5rem; color:#fff; border-radius:6px;
    padding:.38rem 1.1rem .38rem .7rem; font-weight:600; font-size:1.01rem; text-decoration:none;
    box-shadow:0 1px 4px rgba(0,0,0,.1); border:none; transition:background .18s, color .18s;
  }
  .kofi-btn { background:#f45d22; } .kofi-btn:hover { background:#d94c1a; }
  .discord-btn { background:#5865f2; } .discord-btn:hover { background:#404eed; }
  .kofi-cup, .discord-icon { width:22px; height:22px; }

  /* Hero */
  .hero { display:flex; gap: 1rem; padding: 1.2rem; align-items: center; }
  .hero-content { flex: 1; padding: 1rem; }
  .hero h1 { font-size: 2.6rem; line-height: 1.2; color:#e9dfc4; }
  .hero h1 span { color:#7ed957; }
  .subtitle { font-size: 1.2rem; color:#b0b0c0; margin-top:.4rem; }
  .cta-buttons { display:flex; gap:.6rem; margin-top: 1rem; flex-wrap: wrap; }

  .hero-image { flex:1; display:flex; justify-content:center; padding: .8rem; }
  .craft-visual { position: relative; width: 420px; height: 320px; display:flex; align-items:center; justify-content:center; }
  .item-circle {
    position: absolute; width: 110px; height: 110px; border-radius: 999px;
    display:flex; flex-direction:column; align-items:center; justify-content:center;
    background:#25262e; border:1px solid #34353d; box-shadow:0 4px 20px rgba(0,0,0,.3); transition:.2s ease;
  }
  .item-circle:hover { transform: scale(1.04); border-color:#7ed957; box-shadow:0 6px 25px rgba(126,217,87,.18); }
  .item-circle.main { width: 140px; height: 140px; background: linear-gradient(135deg, #2c5282, #3182ce); z-index:2; }
  .item-circle.material { width: 96px; height: 96px; }
  .item-circle.material.top { top: 10px; left: 50%; transform: translateX(-50%); }
  .item-circle.material.right { right: 18px; top: 50%; transform: translateY(-50%); }
  .item-circle.material.bottom { bottom: 12px; left: 50%; transform: translateX(-50%); }
  .icon { font-size: 2.2rem; margin-bottom: .35rem; }
  .label { font-size: .92rem; opacity: .95; }
  .connector { position: absolute; background:#34353d; z-index:1; }
  .connector.v { width: 2px; height: 80px; left: 50%; top: 68px; transform: translateX(-50%); }
  .connector.h { height: 2px; width: 80px; right: 70px; top: 50%; transform: translateY(-50%); }
  .connector.v.bottom { width: 2px; height: 80px; left: 50%; bottom: 62px; transform: translateX(-50%); }

  /* Discord invite */
  .discord-invite {
    display:flex; align-items:center; justify-content:center; gap:.9rem;
    padding: .9rem 1.2rem; background:#23272a; border:1px solid #2b3146; border-radius:10px;
  }
  .discord-emoji img { width: 36px; height: 36px; display:block; }
  .discord-link { color:#8fa6ff; font-weight:700; text-decoration: underline; }
  .discord-link:hover { color:#bfd0ff; }

  /* Features */
  .features { padding: 1.1rem; }
  .section-head { text-align:center; margin-bottom: .8rem; }
  .section-subtitle { color:#b0b0c0; max-width: 720px; margin: .2rem auto 0; }
  .feature-grid {
    display:grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: .8rem; margin-top: 1rem;
  }
  .feature-card { padding: 1rem; transition: .18s ease; }
  .feature-card:hover { transform: translateY(-2px); border-color:#3182ce; box-shadow: 0 10px 20px rgba(0,0,0,.25); }
  .feature-icon { font-size: 2rem; margin-bottom: .4rem; }
  .feature-card h3 { color:#e9dfc4; margin-bottom: .25rem; }
  .feature-card p { color:#b0b0c0; line-height: 1.55; }

  /* About */
  .about { display:flex; gap: 1rem; padding: 1.1rem; align-items: center; }
  .about-content { flex: 1; }
  .about h2 { color:#e9dfc4; margin-bottom: .4rem; }
  .about p { color:#e0e0e0; line-height: 1.6; }
  .personal-note { margin-top: .8rem; border-left: 4px solid #3182ce; }
  .personal-note p { padding: .9rem; color:#e6e8ff; }
  .signature { padding: 0 .9rem .9rem .9rem; color:#e9dfc4; font-weight:700; }
  .about-image { flex:1; display:flex; justify-content:center; }
  .pixel-art {
    width: 280px; height: 280px; background: linear-gradient(135deg, #2c5282, #3182ce);
    border-radius: 999px; position: relative; box-shadow: 0 20px 40px rgba(0,0,0,.3);
  }
  .pixel-art::before {
    content:""; position:absolute; inset: 12%; background:#1e1f25; border-radius: 999px; border: 10px solid #25262e;
  }
  .pixel-art::after { content:"⚒️"; position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-size: 4rem; }

  /* Support */
  .support { padding: 1.1rem; }
  .support-header { text-align:center; }
  .donation-goal { margin: .9rem 0; }
  .goal-info { display:flex; justify-content: space-between; margin-bottom: .5rem; }
  .highlight { color:#7ed957; font-weight: 800; }
  .progress-bar { height: 12px; background:#25262e; border-radius: 999px; overflow:hidden; border:1px solid #2b3146; }
  .progress-fill { height:100%; background: linear-gradient(to right, #7ed957, #3182ce); }
  .donation-options {
    display:grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: .8rem;
  }
  .donation-card { padding: 1rem; display:flex; flex-direction:column; gap:.4rem; }
  .donation-card.featured { border: 2px solid #7ed957; box-shadow:0 10px 28px rgba(0,0,0,.35); transform: translateY(-1px); }
  .donation-tier { color:#e9dfc4; font-weight:800; }
  .donation-amount { color:#7ed957; font-size: 1.6rem; font-weight: 800; }
  .perk-message { color:#b0b0c0; font-style: italic; margin: .2rem 0 .4rem 0; text-align:center; }

  /* Testimonials */
  .testimonials { padding: 1.1rem; }
  .testimonials h2 { text-align:center; margin-bottom: .8rem; }
  .testimonial-grid {
    display:grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: .8rem;
  }
  .testimonial-card { padding: 1rem; position: relative; }
  .quote { position:absolute; top:.3rem; right:.8rem; font-size: 3.2rem; color: rgba(126,217,87,.18); }
  .testimonial-card p { color:#e0e0e0; font-style: italic; line-height: 1.6; margin-bottom: .4rem; }
  .author { color:#e9dfc4; font-weight:700; }

  /* Final CTA */
  .final-cta { padding: 1.1rem; text-align:center; }
  .final-cta h2 { margin-bottom: .6rem; color:#e9dfc4; }

  /* Footer (same vibe as calculator) */
  .site-footer {
    width:100%; background:#181a22; color:#b0b0c0; padding: 24px 0 18px;
    text-align:center; font-size:1rem; border-top:1px solid #23242b; position:relative; z-index:10;
  }
  .footer-content { max-width:900px; margin:0 auto; padding:0 16px; }

  /* Responsive */
  @media (max-width: 1100px) {
    .hero { flex-direction: column; }
    .hero-image { order: -1; }
    .kofi-header-widget { top: .7rem; right:.7rem; }
  }
  @media (max-width: 700px) {
    .main-panel.home { padding: .6rem; }
    .hero h1 { font-size: 2.2rem; }
    .cta-buttons { flex-direction: column; align-items: stretch; }
    .kofi-btn, .discord-btn { font-size: .93rem; padding:.28rem .7rem .28rem .5rem; }
    .kofi-cup, .discord-icon { width:16px; height:16px; }
    .pixel-art { width: 220px; height: 220px; }
  }
</style>