<script lang="ts">
  import { onMount } from 'svelte';
  
  // Feature cards data
  const features = [
    {
      title: "Crafting Calculator",
      description: "Plan complex recipes with our intuitive tree-based calculator that shows exact resource requirements",
      icon: "📊"
    },
    {
      title: "Multi-Recipe Support",
      description: "Calculate requirements for multiple crafts simultaneously and see combined resource needs",
      icon: "🧪"
    },
    {
      title: "Recipe Variations",
      description: "Compare different crafting paths to find the most efficient resource usage",
      icon: "🔄"
    },
    {
      title: "Material Tracking",
      description: "See total resources needed across all your current crafts in one place",
      icon: "📦"
    }
  ];
  
  // Testimonials
  const testimonials = [
    {
      text: "A good tool right ?",
      author: "sizooo 😉"
    },
    {
      text: "Nothing for now :/",
      author: "PlayerName"
    },
    {
      text: "Nothing for now :/",
      author: "PlayerName"
    }
  ];
  
  let supporterCount = 3;
  let donationProgress = 100;

</script>

<!-- Header -->
<header class="app-header">
  <div class="header-content">
    <h1>
      <img src="/images/Logo.jpg" alt="Logo" class="site-logo" />
      BitcraftTools <span class="version">v0.2.2</span>
    </h1>
    <div class="header-actions">
        <button class="btn secondary disabled">Home</button>
        <a href="/calculator" class="btn secondary">BitcraftTool</a>
    </div>
  </div>
</header>

<div class="kofi-header-widget">
  <a href="https://ko-fi.com/sizooo" target="_blank" rel="noopener" class="kofi-btn" title="Support me on Ko-fi">
    <img src="https://storage.ko-fi.com/cdn/cup-border.png" alt="Buy Me a Coffee at ko-fi.com" class="kofi-cup" />
    <span>Support me</span>
  </a>
  <a href="https://discord.gg/TwHEMQNdX8" target="_blank" rel="noopener" class="discord-btn" title="Join our Discord">
    <img src="/images/discord.png" alt="Discord" class="discord-icon" />
    <span>Discord</span>
  </a>
</div>

<div class="home-container">
  <!-- Hero Section -->
  <section class="hero">
    <div class="hero-content">
      <h1>Your Ultimate <span>Bitcraft Online</span> Companion</h1>
      <p class="subtitle">Plan, calculate, and optimize your crafting journey</p>
      <div class="cta-buttons">
        <a href="/calculator" class="btn primary">Start Crafting Now</a>
        <a href="#support" class="btn secondary">Support the Project</a>
      </div>
    </div>
    <div class="hero-image">
      <div class="craft-visual">
        <div class="item-circle main">
          <div class="icon">⚒️</div>
          <div class="label">Starter Tools</div>
        </div>
        <div class="connector"></div>
        <div class="item-circle material">
          <div class="icon">🪵</div>
          <div class="label">Wood</div>
        </div>
        <div class="item-circle material">
          <div class="icon">🪨</div>
          <div class="label">Stone</div>
        </div>
        <div class="item-circle material">
          <div class="icon">🧵</div>
          <div class="label">Fiber</div>
        </div>
      </div>
    </div>
  </section>

    <!-- Discord Invite Section -->
  <div class="discord-invite">
    <span class="discord-emoji"><img src="/images/discord.png" alt="discord-logo"></span>
    <span>
      Join our <a href="https://discord.gg/TwHEMQNdX8" target="_blank" rel="noopener" class="discord-link">Discord server</a>
      to report bugs, suggest features, or chat with the community!
    </span>
  </div>
  
  <!-- Features Section -->
  <section class="features">
    <h2>Powerful Tools for Your Adventure</h2>
    <p class="section-subtitle">Everything you need to master Bitcraft's complex crafting system</p>
    
    <div class="feature-grid">
      {#each features as feature}
        <div class="feature-card">
          <div class="feature-icon">{feature.icon}</div>
          <h3>{feature.title}</h3>
          <p>{feature.description}</p>
        </div>
      {/each}
    </div>
  </section>
  
  <!-- About Section -->
  <section class="about">
    <div class="about-content">
      <h2>Built With Passion</h2>
      <p>BitcraftTools was created by sizooo, a solo developer from France who fell in love with Bitcraft's unique crafting system.</p>
      
      <div class="personal-note">
        <p>As a disabled developer living on a limited income, creating this tool has been both a passion project and a significant challenge. Your support helps me continue development and eventually purchase the game at launch.</p>
        <div class="signature">- sizooo, Creator</div>
      </div>
    </div>
    <div class="about-image">
      <div class="pixel-art"></div>
    </div>
  </section>
  
  <!-- Support Section -->
  <section id="support" class="support">
    <div class="support-header">
      <h2>Support the Project</h2>
      <p>Help keep BitcraftTools free and accessible for all players</p>
      <p>and help me buying the game :)</p>
    </div>
    
    <div class="donation-goal">
      <div class="goal-info">
        <div class="goal-text">
          <span class="highlight">{donationProgress}%</span> of monthly goal ($30/$10)
        </div>
        <div class="supporters">
          <span class="highlight">{supporterCount}</span> supporters
        </div>
      </div>
      <div class="progress-bar">
        <div class="progress-fill" style={`width: ${donationProgress}%`}></div>
      </div>
    </div>
    
    <div class="donation-options">
        <div class="donation-card">
            <div class="donation-tier">Buy me a coffee ☕</div>
            <div class="donation-amount">$1</div>
            <div class="perk-message">Support BitcraftTools development</div>
            <a href="https://ko-fi.com/sizooo" target="_blank" rel="noopener" class="donate-btn">Support</a>
        </div>
        
        <div class="donation-card featured">
            <div class="donation-tier">Support the development 🛠️</div>
            <div class="donation-amount">$3</div>
            <div class="perk-message">Help keep the tool free for everyone</div>
            <a href="https://ko-fi.com/sizooo" target="_blank" rel="noopener" class="donate-btn">Support</a>
        </div>
        
        <div class="donation-card">
            <div class="donation-tier">Help me buy the game 🎮</div>
            <div class="donation-amount">$10</div>
            <div class="perk-message">Show extra support for the creator</div>
            <a href="https://ko-fi.com/sizooo" target="_blank" rel="noopener" class="donate-btn">Support</a>
        </div>
    </div>
  </section>
  
  <!-- Testimonials -->
  <section class="testimonials">
    <h2>What Players Say</h2>
    <div class="testimonial-grid">
      {#each testimonials as testimonial}
        <div class="testimonial-card">
          <div class="quote">"</div>
          <p>{testimonial.text}</p>
          <div class="author">- {testimonial.author}</div>
        </div>
      {/each}
    </div>
  </section>
  
  <!-- Final CTA -->
  <section class="final-cta">
    <h2>Ready to Enhance Your Bitcraft Experience?</h2>
    <div class="cta-buttons">
      <a href="/calculator" class="btn primary">Start Crafting Now</a>
      <a href="#support" class="btn secondary">Support the Project</a>
    </div>
  </section>
</div>

<footer class="site-footer">
  <div class="footer-content">
    <span>
      <strong>Unofficial Tool Disclaimer:</strong> This tool is a fan-made project and is not affiliated with, endorsed by, or supported by Clockwork Labs, the developers of BitCraft Online. All BitCraft Online trademarks and assets belong to their respective owners.
    </span>
  </div>
</footer>

<style>
  /* Global Styles */
  :global(*) {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
    font-family: 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif;
  }

  .btn.secondary.disabled {
    opacity: 0.5;
    cursor: not-allowed;
    pointer-events: none;
    border: none;
  }
  
  .home-container {
    background: #0f0e11;
    color: #e0e0e0;
    min-height: 100vh;
    padding-bottom: 80px;
  }
  
  section {
    max-width: 1200px;
    margin: 0 auto;
    padding: 80px 20px;
  }
  
  h1, h2, h3 {
    color: #e9dfc4;
    font-weight: 600;
    margin-bottom: 10px;
  }
  
  .btn {
    display: inline-block;
    padding: 12px 30px;
    border-radius: 6px;
    font-weight: 500;
    font-size: 1.1rem;
    cursor: pointer;
    transition: all 0.2s;
    text-decoration: none;
    text-align: center;
  }
  
  .btn.primary {
    background: #3182ce;
    color: white;
    border: none;
  }
  
  .btn.primary:hover {
    background: #2b6cb0;
    transform: translateY(-2px);
    box-shadow: 0 4px 12px rgba(49, 130, 206, 0.3);
  }
  
  .btn.secondary {
    background: transparent;
    color: #e9dfc4;
    border: 2px solid #e9dfc4;
  }
  
  .btn.secondary:hover {
    background: rgba(233, 223, 196, 0.1);
    transform: translateY(-2px);
  }
  
  .highlight {
    color: #7ed957;
    font-weight: 700;
  }
  
  /* Hero Section */
  .hero {
    display: flex;
    align-items: center;
    gap: 50px;
    padding-top: 100px;
    padding-bottom: 100px;
  }
  
  .hero-content {
    flex: 1;
  }
  
  .hero h1 {
    font-size: 3.5rem;
    line-height: 1.2;
    margin-bottom: 20px;
  }
  
  .hero h1 span {
    color: #7ed957;
  }
  
  .subtitle {
    font-size: 1.5rem;
    color: #b0b0c0;
    margin-bottom: 40px;
  }
  
  .cta-buttons {
    display: flex;
    gap: 20px;
    margin-top: 30px;
  }
  
  .hero-image {
    flex: 1;
    display: flex;
    justify-content: center;
  }
  
  .craft-visual {
    position: relative;
    width: 400px;
    height: 300px;
  }
  
  .item-circle {
    position: absolute;
    width: 120px;
    height: 120px;
    border-radius: 50%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    background: #25262e;
    border: 2px solid #34353d;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
    transition: all 0.3s;
  }
  
  .item-circle:hover {
    transform: scale(1.05);
    border-color: #7ed957;
    box-shadow: 0 6px 25px rgba(126, 217, 87, 0.2);
  }
  
  .item-circle.main {
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: 140px;
    height: 140px;
    background: linear-gradient(135deg, #2c5282, #3182ce);
    z-index: 2;
  }
  
  .item-circle.material {
    width: 100px;
    height: 100px;
  }
  
  .item-circle.material:nth-child(2) {
    top: 20px;
    left: 50%;
    transform: translateX(-50%);
  }
  
  .item-circle.material:nth-child(3) {
    top: 50%;
    right: 20px;
    transform: translateY(-50%);
  }
  
  .item-circle.material:nth-child(4) {
    bottom: 20px;
    left: 50%;
    transform: translateX(-50%);
  }
  
  .icon {
    font-size: 2.5rem;
    margin-bottom: 10px;
  }
  
  .label {
    font-size: 0.9rem;
    font-weight: 500;
    text-align: center;
  }
  
  .connector {
    position: absolute;
    background: #34353d;
    z-index: 1;
  }
  
  .connector:nth-child(2) {
    top: 70px;
    left: 50%;
    height: 80px;
    width: 2px;
    transform: translateX(-50%);
  }
  
  .connector:nth-child(3) {
    top: 50%;
    right: 70px;
    width: 80px;
    height: 2px;
    transform: translateY(-50%);
  }
  
  .connector:nth-child(4) {
    bottom: 70px;
    left: 50%;
    height: 80px;
    width: 2px;
    transform: translateX(-50%);
  }
  
  /* Features Section */
  .features {
    background: linear-gradient(to bottom, #0f0e11, #18171a);
    border-top: 1px solid #25262e;
    border-bottom: 1px solid #25262e;
  }
  
  .section-subtitle {
    font-size: 1.2rem;
    color: #b0b0c0;
    text-align: center;
    max-width: 700px;
    margin: 0 auto 50px;
  }
  
  .feature-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 30px;
  }
  
  .feature-card {
    background: #1e1f25;
    border-radius: 10px;
    padding: 30px;
    border: 1px solid #2d2e38;
    transition: all 0.3s;
  }
  
  .feature-card:hover {
    transform: translateY(-5px);
    border-color: #3182ce;
    box-shadow: 0 10px 25px rgba(0, 0, 0, 0.3);
  }
  
  .feature-icon {
    font-size: 2.5rem;
    margin-bottom: 20px;
  }
  
  .feature-card h3 {
    font-size: 1.5rem;
    margin-bottom: 15px;
  }
  
  .feature-card p {
    color: #b0b0c0;
    line-height: 1.6;
  }
  
  /* About Section */
  .about {
    display: flex;
    gap: 50px;
    align-items: center;
  }
  
  .about-content {
    flex: 1;
  }
  
  .about h2 {
    margin-bottom: 25px;
  }
  
  .about p {
    font-size: 1.1rem;
    line-height: 1.7;
    margin-bottom: 20px;
    color: #e0e0e0;
  }
  
  .personal-note {
    background: rgba(49, 130, 206, 0.1);
    border-left: 4px solid #3182ce;
    padding: 25px;
    border-radius: 0 8px 8px 0;
    margin-top: 30px;
  }
  
  .personal-note p {
    font-style: italic;
    color: #e0e0f0;
  }
  
  .signature {
    font-weight: 600;
    margin-top: 15px;
    color: #e9dfc4;
  }
  
  .about-image {
    flex: 1;
    display: flex;
    justify-content: center;
  }
  
  .pixel-art {
    width: 300px;
    height: 300px;
    background: linear-gradient(135deg, #2c5282, #3182ce);
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    overflow: hidden;
    box-shadow: 0 20px 40px rgba(0, 0, 0, 0.3);
  }
  
  .pixel-art::before {
    content: "";
    position: absolute;
    width: 80%;
    height: 80%;
    background: #1e1f25;
    border-radius: 50%;
    border: 10px solid #25262e;
  }
  
  .pixel-art::after {
    content: "⚒️";
    font-size: 5rem;
    z-index: 2;
  }
  
  /* Support Section */
  .support {
    background: linear-gradient(to bottom, #18171a, #0f0e11);
    border-top: 1px solid #25262e;
    border-bottom: 1px solid #25262e;
  }
  
  .support-header {
    text-align: center;
    max-width: 700px;
    margin: 0 auto 50px;
  }
  
  .support-header p {
    font-size: 1.2rem;
    color: #b0b0c0;
  }
  
  .donation-goal {
    background: #1e1f25;
    border-radius: 10px;
    padding: 25px;
    margin-bottom: 50px;
    border: 1px solid #2d2e38;
  }
  
  .goal-info {
    display: flex;
    justify-content: space-between;
    margin-bottom: 15px;
    font-size: 1.1rem;
  }
  
  .progress-bar {
    height: 12px;
    background: #25262e;
    border-radius: 6px;
    overflow: hidden;
  }
  
  .progress-fill {
    height: 100%;
    background: linear-gradient(to right, #7ed957, #3182ce);
    border-radius: 6px;
    transition: width 1s ease-out;
  }
  
  .donation-options {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
    gap: 30px;
  }
  
  .donation-card {
    background: #1e1f25;
    border-radius: 10px;
    padding: 30px;
    border: 1px solid #2d2e38;
    display: flex;
    flex-direction: column;
    transition: all 0.3s;
  }
  
  .donation-card.featured {
    border: 2px solid #7ed957;
    transform: scale(1.05);
    z-index: 1;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);
  }
  
  .donation-card:hover {
    transform: translateY(-5px);
    border-color: #3182ce;
  }
  
  .donation-card.featured:hover {
    transform: scale(1.08) translateY(-5px);
  }
  
  .donation-tier {
    font-size: 1.4rem;
    font-weight: 600;
    color: #e9dfc4;
    margin-bottom: 5px;
  }
  
  .donation-amount {
    font-size: 2rem;
    font-weight: 700;
    color: #7ed957;
    margin-bottom: 20px;
  }
.perk-message {
  margin: 18px 0 25px 0;
  color: #b0b0c0;
  font-style: italic;
  text-align: center;
}
  
  .donate-btn {
    padding: 12px 20px;
    background: #3182ce;
    color: white;
    border: none;
    border-radius: 6px;
    font-size: 1.1rem;
    font-weight: 500;
    cursor: pointer;
    transition: background 0.2s;
  }
  
  .donate-btn:hover {
    background: #2b6cb0;
  }
  
  /* Testimonials */
  .testimonials h2 {
    text-align: center;
    margin-bottom: 50px;
  }
  
  .testimonial-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 30px;
  }
  
  .testimonial-card {
    background: #1e1f25;
    border-radius: 10px;
    padding: 30px;
    position: relative;
    border: 1px solid #2d2e38;
  }
  
  .quote {
    position: absolute;
    top: 20px;
    right: 30px;
    font-size: 4rem;
    color: rgba(126, 217, 87, 0.2);
    line-height: 1;
  }
  
  .testimonial-card p {
    font-size: 1.1rem;
    line-height: 1.7;
    margin-bottom: 20px;
    font-style: italic;
    color: #e0e0e0;
  }
  
  .author {
    font-weight: 600;
    color: #e9dfc4;
  }
  
  /* Final CTA */
  .final-cta {
    text-align: center;
    padding-top: 0;
  }
  
  .final-cta h2 {
    margin-bottom: 30px;
    font-size: 2.2rem;
  }

/* Header Styles */
  .app-header {
    background: linear-gradient(135deg, #2c5282, #3182ce);
    color: white;
    padding: 1rem 2rem;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.2);
  }
  
  .header-content {
    max-width: 1400px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  
  .app-header h1 {
    display: flex;
    align-items: center;
    font-size: 1.8rem;
    font-weight: 600;
    line-height: 1.2;
    gap: 10px;
  }
  
  .version {
    font-size: 1rem;
    opacity: 0.8;
    margin-left: 0.5rem;
  }
  
  .header-actions {
    display: flex;
    gap: 0.8rem;
  }
  
  .btn {
    padding: 0.5rem 1rem;
    border-radius: 6px;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s;
    border: none;
  }

.discord-invite {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  background: #23272a;
  color: #fff;
  border-radius: 10px;
  margin: 0px auto 50px auto;
  max-width: 600px;
  padding: 18px 28px;
  font-size: 1.15rem;
  box-shadow: 0 4px 16px rgba(0,0,0,0.15);
}

.discord-emoji img {
  width: 44px;
  height: 44px;
  display: block;
}

.discord-link {
  color: #7289da;
  font-weight: 600;
  text-decoration: underline;
  transition: color 0.2s;
}

.discord-link:hover {
  color: #aabfff;
}
.site-logo {
  height: 40px;
  vertical-align: middle;
  display: inline-block;
  border-radius: 10px;
}
.kofi-header-widget {
    position: absolute;
    top: 1.2rem;
    right: 2.2rem;
    z-index: 100;
    display: flex;
    align-items: center;
    gap: 0.7rem;
  }
  .kofi-btn {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    background: #f45d22;
    color: #fff;
    border-radius: 6px;
    padding: 0.38rem 1.1rem 0.38rem 0.7rem;
    font-weight: 600;
    font-size: 1.01rem;
    text-decoration: none;
    box-shadow: 0 1px 4px rgba(0,0,0,0.10);
    border: none;
    transition: background 0.18s, color 0.18s;
  }
  .kofi-btn:hover {
    background: #d94c1a;
    color: #fff;
  }
  .kofi-cup {
    width: 22px;
    height: 22px;
    display: inline-block;
    vertical-align: middle;
  }
  .discord-btn {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    background: #5865F2;
    color: #fff;
    border-radius: 6px;
    padding: 0.38rem 1.1rem 0.38rem 0.7rem;
    font-weight: 600;
    font-size: 1.01rem;
    text-decoration: none;
    box-shadow: 0 1px 4px rgba(0,0,0,0.10);
    border: none;
    transition: background 0.18s, color 0.18s;
  }
  .discord-btn:hover {
    background: #404eed;
    color: #fff;
  }
  .discord-icon {
    width: 22px;
    height: 22px;
    display: inline-block;
    vertical-align: middle;
  }
  
  /* Responsive Design */
  @media (max-width: 900px) {
    .hero {
      flex-direction: column;
      text-align: center;
      padding-top: 60px;
    }
    
    .cta-buttons {
      justify-content: center;
    }
    
    .about {
      flex-direction: column;
    }
    
    .craft-visual {
      width: 300px;
      height: 250px;
    }
  }
  
  @media (max-width: 600px) {
    .cta-buttons {
      flex-direction: column;
      gap: 15px;
    }
    
    .hero h1 {
      font-size: 2.5rem;
    }
    
    .subtitle {
      font-size: 1.2rem;
    }
  }

  .site-footer {
  width: 100%;
  background: #181a22;
  color: #b0b0c0;
  padding: 24px 0 18px 0;
  text-align: center;
  font-size: 1rem;
  border-top: 1px solid #23242b;
  margin-top: 0;
  position: relative;
  z-index: 10;
}
.footer-content {
  max-width: 900px;
  margin: 0 auto;
  padding: 0 16px;
}
@media (max-width: 600px) {
  .site-footer { font-size: 0.93rem; padding: 18px 0 14px 0; }
}
</style>