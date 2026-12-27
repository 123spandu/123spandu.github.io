/* =========================================================
   Spandana N — Portfolio interactions
   ========================================================= */
(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const hasGSAP = typeof window.gsap !== "undefined" && typeof window.ScrollTrigger !== "undefined";
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  if (hasGSAP && !reduceMotion) document.documentElement.classList.add("js-anim");
  document.body.classList.add("is-loading");

  /* ---------- Text splitting ---------- */
  $$(".split-chars").forEach((el) => {
    el.innerHTML = [...el.textContent].map((c) => `<span class="char">${c === " " ? "&nbsp;" : c}</span>`).join("");
  });
  $$(".split-words").forEach((el) => {
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
            const w = document.createElement("span");
            w.className = "word";
            const inGrad = n.parentElement && n.parentElement.closest(".grad");
            w.innerHTML = `<span${inGrad ? ' class="grad"' : ""}>${part}</span>`;
            frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && !n.classList.contains("word")) walk(n);
      });
    };
    walk(el);
  });

  /* ---------- Smooth scroll (Lenis) ---------- */
  let lenis = null;
  if (typeof window.Lenis !== "undefined" && !reduceMotion) {
    lenis = new Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
    lenis.stop();
    if (hasGSAP) {
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add((t) => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
      requestAnimationFrame(raf);
    }
  }
  const scrollToTarget = (target) => {
    if (lenis) lenis.scrollTo(target, { offset: -20, duration: 1.4 });
    else (typeof target === "string" ? $(target) : target)?.scrollIntoView({ behavior: "smooth" });
  };
  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener("click", (e) => {
      const id = a.getAttribute("href");
      if (id.length < 2 && id !== "#") return;
      const target = id === "#top" || id === "#" ? 0 : $(id);
      if (target === null) return;
      e.preventDefault();
      nav.classList.remove("is-open");
      burger.setAttribute("aria-expanded", "false");
      scrollToTarget(target);
    });
  });

  /* ---------- Loader ---------- */
  const loader = $("#loader");
  const finishLoad = () => {
    document.body.classList.remove("is-loading");
    lenis?.start();
    if (!hasGSAP || reduceMotion) { loader.remove(); startHero(); return; }
    gsap.to(loader, {
      yPercent: -100, duration: 1, ease: "expo.inOut",
      onComplete: () => loader.remove(),
    });
    startHero(0.45);
  };
  if (hasGSAP && !reduceMotion) {
    const counter = { v: 0 };
    gsap.to(counter, {
      v: 100, duration: 1.6, ease: "power2.inOut",
      onUpdate: () => {
        $("#loaderCount").textContent = Math.round(counter.v);
        $("#loaderBar").style.width = counter.v + "%";
      },
      onComplete: finishLoad,
    });
  } else {
    finishLoad();
  }

  /* ---------- Hero intro ---------- */
  function startHero(delay = 0) {
    if (!hasGSAP || reduceMotion) { heroCounters(); return; }
    const tl = gsap.timeline({ delay });
    tl.from(".hero__title .char", { yPercent: 110, rotate: 6, duration: 1.1, ease: "expo.out", stagger: 0.045 })
      .to("[data-hero]", { opacity: 1, y: 0, duration: 0.9, ease: "power3.out", stagger: 0.08 }, "-=0.7");
    tl.add(heroCounters, "-=0.4");
  }

  /* ---------- Hero counters ---------- */
  function heroCounters() {
    $$("[data-hcount]").forEach((el) => {
      const end = parseFloat(el.dataset.hcount), dec = parseInt(el.dataset.dec || "0", 10);
      const fmt = (v) => (dec ? v.toFixed(dec) : Math.round(v).toLocaleString("en-IN"));
      if (!window.gsap || reduceMotion) { el.textContent = fmt(end); return; }
      const o = { v: 0 };
      gsap.to(o, { v: end, duration: 2.2, ease: "power3.out", onUpdate: () => (el.textContent = fmt(o.v)), onComplete: () => (el.textContent = fmt(end)) });
    });
  }

  /* ---------- Live GitHub activity (public API, no auth) ---------- */
  (async () => {
    const txt = $("#ghActivityText");
    if (!txt) return;
    const ago = (d) => {
      const s = (Date.now() - new Date(d)) / 1000;
      if (s < 3600) return `${Math.max(1, Math.round(s / 60))}m ago`;
      if (s < 86400) return `${Math.round(s / 3600)}h ago`;
      if (s < 86400 * 30) return `${Math.round(s / 86400)}d ago`;
      return new Date(d).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
    };
    try {
      const ctrl = new AbortController();
      setTimeout(() => ctrl.abort(), 6000);
      const res = await fetch("https://api.github.com/users/123spandu/events/public?per_page=20", { signal: ctrl.signal, headers: { Accept: "application/vnd.github+json" } });
      if (!res.ok) throw new Error(res.status);
      const ev = (await res.json()).find((e) => ["PushEvent", "CreateEvent", "PullRequestEvent"].includes(e.type));
      if (!ev) return;
      const repo = ev.repo.name.split("/")[1];
      txt.innerHTML = `Last push <b>${ago(ev.created_at)}</b> · ${repo.length > 22 ? repo.slice(0, 21) + "…" : repo}`;
      $("#ghActivity").href = `https://github.com/${ev.repo.name}`;
    } catch { /* keep the plain "GitHub activity" link */ }
  })();

  /* ---------- Local time (Bengaluru) ---------- */
  const timeEl = $("#localTime");
  const tick = () => {
    timeEl.textContent = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" }).format(new Date()) + " IST";
  };
  tick(); setInterval(tick, 30000);
  $("#year").textContent = new Date().getFullYear();

  /* ---------- Nav: hide on scroll, active link, mobile menu ---------- */
  const nav = $("#nav");
  const burger = $("#burger");
  burger.addEventListener("click", () => {
    const open = nav.classList.toggle("is-open");
    burger.setAttribute("aria-expanded", String(open));
  });
  let lastY = 0;
  const progress = $("#progressBar");
  const onScroll = () => {
    const y = window.scrollY;
    nav.classList.toggle("is-hidden", y > lastY && y > 300 && !nav.classList.contains("is-open"));
    lastY = y;
    const max = document.documentElement.scrollHeight - innerHeight;
    progress.style.transform = `scaleX(${max > 0 ? y / max : 0})`;
  };
  window.addEventListener("scroll", onScroll, { passive: true });

  const links = $$(".nav__links a");
  const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) {
        links.forEach((l) => l.classList.toggle("is-active", l.getAttribute("href") === "#" + en.target.id));
      }
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  $$("main section[id]").forEach((s) => sectionObserver.observe(s));

  /* ---------- Custom cursor ---------- */
  if (finePointer) {
    const cursor = $(".cursor"), dot = $(".cursor__dot"), ring = $(".cursor__ring"), label = $(".cursor__label");
    let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
    window.addEventListener("pointermove", (e) => { mx = e.clientX; my = e.clientY; dot.style.transform = `translate(${mx}px, ${my}px)`; });
    const loop = () => {
      rx += (mx - rx) * 0.16; ry += (my - ry) * 0.16;
      ring.style.transform = `translate(${rx}px, ${ry}px)`;
      requestAnimationFrame(loop);
    };
    loop();
    document.addEventListener("pointerover", (e) => {
      const t = e.target.closest("[data-cursor]");
      if (t) { label.textContent = t.dataset.cursor; cursor.classList.add("is-hover"); return; }
      if (e.target.closest("a, button")) cursor.classList.add("is-link");
    });
    document.addEventListener("pointerout", (e) => {
      if (e.target.closest("[data-cursor]")) cursor.classList.remove("is-hover");
      if (e.target.closest("a, button")) cursor.classList.remove("is-link");
    });
  }

  /* ---------- Magnetic buttons ---------- */
  if (finePointer && !reduceMotion) {
    $$(".magnetic").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
        el.style.transform = `translate(${x * 0.28}px, ${y * 0.35}px)`;
      });
      el.addEventListener("pointerleave", () => {
        el.style.transition = "transform 0.6s cubic-bezier(.22,1,.36,1)";
        el.style.transform = "";
        setTimeout(() => (el.style.transition = ""), 600);
      });
    });
  }

  /* ---------- Spotlight cards ---------- */
  $$(".spot").forEach((el) => {
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - r.left}px`);
      el.style.setProperty("--my", `${e.clientY - r.top}px`);
    });
  });

  /* ---------- 3D tilt cards ---------- */
  if (finePointer && !reduceMotion) {
    const tilt = (el, max) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        el.style.transition = "transform 0.1s";
        el.style.transform = `rotateY(${(px - 0.5) * max}deg) rotateX(${(0.5 - py) * max}deg) translateZ(0)`;
        el.style.setProperty("--gx", `${px * 100}%`);
        el.style.setProperty("--gy", `${py * 100}%`);
      });
      el.addEventListener("pointerleave", () => {
        el.style.transition = "transform 0.8s cubic-bezier(.22,1,.36,1)";
        el.style.transform = "";
      });
    };
    $$(".tilt").forEach((el) => tilt(el, 12));
    $$(".tilt-soft").forEach((el) => { el.style.transformStyle = "preserve-3d"; tilt(el, 6); });
  }

  /* ---------- Copy email ---------- */
  const toast = $("#toast");
  $("#copyEmail")?.addEventListener("click", async (e) => {
    const email = e.currentTarget.dataset.email;
    try { await navigator.clipboard.writeText(email); toast.textContent = "Email copied ✓"; }
    catch { window.location.href = `mailto:${email}`; return; }
    toast.classList.add("is-show");
    setTimeout(() => toast.classList.remove("is-show"), 2200);
  });

  /* ---------- Skills: data, logo grid, filters, marquee ---------- */
  const I = "assets/icons/";
  const glyph = {
    rag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="5"/><path d="m14 14 6 6"/><path d="M8 9h4M8 11.5h3"/></svg>',
    vector: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5.5" rx="7" ry="2.5"/><path d="M5 5.5v13c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5v-13"/><circle cx="9" cy="12" r="1" fill="currentColor"/><circle cx="14" cy="14" r="1" fill="currentColor"/><circle cx="12" cy="17" r="1" fill="currentColor"/></svg>',
    etl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="9" width="5" height="6" rx="1"/><rect x="17" y="9" width="5" height="6" rx="1"/><path d="M7 12h3m4 0h3"/><path d="m10 9 2 3-2 3"/><path d="m14 9-2 3 2 3"/></svg>',
    micro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="5" rx="1"/><rect x="2" y="17" width="6" height="5" rx="1"/><rect x="16" y="17" width="6" height="5" rx="1"/><path d="M12 7v5M5 17v-2.5h14V17M12 12v2.5"/></svg>',
    bedrock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 3 7v10l9 5 9-5V7z"/><path d="m12 8 1.2 2.8L16 12l-2.8 1.2L12 16l-1.2-2.8L8 12l2.8-1.2z" fill="currentColor"/></svg>',
    genai: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><path d="m12 7 1.6 3.4L17 12l-3.4 1.6L12 17l-1.6-3.4L7 12l3.4-1.6z" fill="currentColor"/><path d="M5.6 5.6l1.5 1.5M16.9 16.9l1.5 1.5M5.6 18.4l1.5-1.5M16.9 7.1l1.5-1.5"/></svg>',
    llm: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/></svg>',
    agents: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="2.5"/><circle cx="5" cy="18" r="2.5"/><circle cx="19" cy="18" r="2.5"/><path d="M12 7.5v4M12 11.5 6.5 16M12 11.5l5.5 4.5M7.5 18h9"/></svg>',
    prompt: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="m7 10 3 2-3 2M12 15h5"/></svg>',
    rest: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h11l-3-3M17 17H6l3 3"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V4M4 20h16"/><path d="M8 16v-4M12 16V8M16 16v-6"/></svg>',
    test: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/><path d="m9 15 2 2 4-4"/></svg>',
    dsa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="2.2"/><circle cx="6" cy="13" r="2.2"/><circle cx="18" cy="13" r="2.2"/><circle cx="9" cy="20" r="1.8"/><path d="m10.4 6.6-3 4.6M13.6 6.6l3 4.6M6.8 15l1.6 3.3"/></svg>',
    oop: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m12 2 8.5 5v10L12 22l-8.5-5V7z"/><path d="M12 12 3.5 7M12 12l8.5-5M12 12v10"/></svg>',
    dbms: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/></svg>',
    sql: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11M15 9v11"/></svg>',
    design: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="8.5" y="14" width="7" height="7" rx="1.5"/><path d="M6.5 10v2h11v-2M12 12v2"/></svg>',
    problem: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>',
  };
  const CAT = {
    frontend: { label: "Frontend", c: "var(--blue)" },
    backend: { label: "Backend", c: "var(--green)" },
    ai: { label: "AI & Data", c: "var(--pink)" },
    cloud: { label: "Cloud & DB", c: "var(--orange)" },
    tools: { label: "Tools", c: "var(--cyan)" },
    core: { label: "Core CS", c: "var(--yellow)" },
  };
  const SKILLS = [
    ["JavaScript", "frontend", "javascript-original.svg"], ["React.js", "frontend", "react-original.svg"],
    ["HTML5", "frontend", "html5-original.svg"], ["CSS3", "frontend", "css3-original.svg"],
    ["Bootstrap", "frontend", "bootstrap-original.svg"], ["Vite", "frontend", "vitejs-original.svg"],
    ["Recharts", "frontend", null, "chart"], ["TypeScript", "frontend", "typescript-original.svg"],
    ["Next.js", "frontend", "nextjs-original.svg"], ["Tailwind CSS", "frontend", "tailwindcss-original.svg"],
    ["Python", "backend", "python-original.svg"], ["Java", "backend", "java-original.svg"],
    ["Spring Boot", "backend", "spring-original.svg"], ["FastAPI", "backend", "fastapi-original.svg"],
    ["Node.js", "backend", "nodejs-original.svg"], ["Express", "backend", "express-original.svg"],
    ["REST APIs", "backend", null, "rest"], ["JSON", "backend", "json-original.svg"], ["JWT", "backend", "jwt-original.svg"],
    ["Flask", "backend", "flask-original.svg"], ["Microservices", "backend", null, "micro"],
    ["Amazon Bedrock", "ai", null, "bedrock"], ["Generative AI", "ai", null, "genai"], ["LLM Apps", "ai", null, "llm"],
    ["Multi-Agent AI", "ai", null, "agents"], ["Prompt Engineering", "ai", null, "prompt"], ["Pandas", "ai", "pandas-original.svg"],
    ["RAG", "ai", null, "rag"], ["Vector DBs", "ai", null, "vector"], ["scikit-learn", "ai", "scikitlearn-original.svg"],
    ["TensorFlow", "ai", "tensorflow-original.svg"], ["PySpark", "ai", "apachespark-original.svg"], ["ETL Pipelines", "ai", null, "etl"],
    ["AWS Lambda", "cloud", "aws-lambda.svg"], ["AWS Glue", "cloud", "aws-glue.svg"], ["Amazon S3", "cloud", "aws-s3.svg"],
    ["Amazon SES", "cloud", "aws-ses.svg"], ["DynamoDB", "cloud", "aws-dynamodb.svg"], ["API Gateway", "cloud", "aws-apigateway.svg"],
    ["MySQL", "cloud", "mysql-original.svg"], ["PostgreSQL", "cloud", "postgresql-original.svg"], ["Neo4j", "cloud", "neo4j-original.svg"],
    ["Step Functions", "cloud", "aws-stepfunctions.svg"], ["Amazon AppFlow", "cloud", "aws-appflow.svg"], ["Firebase", "cloud", "firebase-original.svg"],
    ["Git", "tools", "git-original.svg"], ["GitHub", "tools", "github-original.svg"], ["Docker", "tools", "docker-original.svg"],
    ["Kubernetes", "tools", "kubernetes-original.svg"], ["Linux", "tools", "linux-original.svg"], ["CI/CD", "tools", "githubactions-original.svg"],
    ["DevTools", "tools", "chrome-original.svg"], ["Testing", "tools", null, "test"], ["GitHub Copilot", "tools", "githubcopilot-original.svg"],
    ["Data Structures & Algorithms", "core", null, "dsa"], ["OOP", "core", null, "oop"], ["DBMS", "core", null, "dbms"],
    ["SQL", "core", null, "sql"], ["Software Design", "core", null, "design"], ["Problem Solving", "core", null, "problem"],
  ];
  const logoHTML = (file, g) => file ? `<img src="${I}${file}" alt="" loading="lazy" />` : glyph[g];

  // periodic table of skills: one numbered tile per skill, coloured by group
  const SHORT = { "Data Structures & Algorithms": "DSA", "Prompt Engineering": "Prompting", "Software Design": "Design", "Problem Solving": "Solving", "AWS Lambda": "Lambda", "AWS Glue": "Glue", "Amazon S3": "S3", "Amazon SES": "SES", "Amazon Bedrock": "Bedrock", "Generative AI": "GenAI", "Multi-Agent AI": "Multi-Agent", "API Gateway": "API GW", "Step Functions": "Step Fn", "Amazon AppFlow": "AppFlow", "GitHub Copilot": "Copilot", "ETL Pipelines": "ETL", "Microservices": "Microsvc", "Tailwind CSS": "Tailwind" };
  const SYM = (name) => name.replace(/[^A-Za-z0-9 ]/g, " ").trim().split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const ptGrid = $("#ptGrid"), ptLegend = $("#ptLegend");
  if (ptGrid) {
    ptGrid.innerHTML = SKILLS.map(([name, cat, file, g], i) => `
      <div class="pt" data-cat="${cat}" style="--c:${CAT[cat].c}" tabindex="0" aria-label="${name}">
        <span class="pt__n">${String(i + 1).padStart(2, "0")}</span>
        <span class="pt__sym">${SYM(name)}</span>
        <span class="pt__logo${file ? "" : " pt__logo--glyph"}">${logoHTML(file, g)}</span>
        <span class="pt__name">${SHORT[name] || name}</span>
        <span class="pt__tip">${name}<em>${CAT[cat].label}</em></span>
      </div>`).join("");
    ptLegend.innerHTML = Object.entries(CAT).map(([k, v]) =>
      `<button class="pt-key" data-cat="${k}" style="--c:${v.c}"><i></i>${v.label}<b>${SKILLS.filter((s) => s[1] === k).length}</b></button>`).join("");
    let locked = null;
    const light = (cat) => {
      ptGrid.classList.toggle("is-focus", !!cat);
      $$(".pt", ptGrid).forEach((t) => t.classList.toggle("is-lit", t.dataset.cat === cat));
      $$(".pt-key", ptLegend).forEach((k) => k.classList.toggle("is-on", k.dataset.cat === cat));
    };
    $$(".pt-key", ptLegend).forEach((k) => {
      k.addEventListener("mouseenter", () => light(k.dataset.cat));
      k.addEventListener("mouseleave", () => light(locked));
      k.addEventListener("click", () => { locked = locked === k.dataset.cat ? null : k.dataset.cat; light(locked); });
    });
  }
  // skills: filter by proficiency level
  const stkGrid = $("#stkGrid");
  if (stkGrid) {
    $$(".stk__lv").forEach((b) => b.addEventListener("click", () => {
      const lv = b.dataset.lv;
      $$(".stk__lv").forEach((x) => x.classList.toggle("is-on", x === b));
      stkGrid.classList.toggle("is-filter", lv !== "all");
      $$("li[data-lv]", stkGrid).forEach((li) => li.classList.toggle("is-hit", li.dataset.lv === lv));
    }));
  }
  // professional skills: hover / tap a pill to see its evidence
  const softPills = $$(".soft2__pill");
  softPills.forEach((pill) => {
    const show = () => {
      softPills.forEach((x) => x.classList.toggle("is-on", x === pill));
      $("#softName").textContent = pill.textContent;
      $("#softEv").textContent = pill.dataset.ev;
      const proof = $("#softProof");
      proof.style.setProperty("--c", getComputedStyle(pill).getPropertyValue("--c"));
      proof.classList.remove("is-swap"); void proof.offsetWidth; proof.classList.add("is-swap");
    };
    pill.addEventListener("mouseenter", show);
    pill.addEventListener("focus", show);
    pill.addEventListener("click", show);
  });

  // logo marquee (tech with real logos only), duplicated for a seamless loop
  const mq = $("#logoMarquee");
  const mqItems = SKILLS.filter((s) => s[2] && !["JSON", "JWT", "DevTools"].includes(s[0]))
    .map(([name, , file]) => `<span class="mq-item"><span class="logo"><img src="${I}${file}" alt="" /></span>${name}</span>`).join("");
  mq.innerHTML = mqItems + mqItems;

  /* ---------- Education roadmap: winding road + traveller ---------- */
  const roadmap = $("#roadmap");
  const road = { svg: $("#roadSvg"), base: $(".road__base"), lane: $(".road__lane"), prog: $(".road__progress"), len: 0, progress: 0 };
  const traveler = $("#traveler");
  const stops = $$("[data-stop]", roadmap);
  const centerOf = (el, box) => { const b = el.getBoundingClientRect(); return [b.left + b.width / 2 - box.left, b.top + b.height / 2 - box.top]; };
  // collapsible achievement lists (stats stay visible)
  $$(".wins", roadmap).forEach((w) => {
    const list = $(".wins__list", w);
    if (!list) return;
    const n = list.children.length;
    const btn = document.createElement("button");
    btn.className = "wins__more";
    btn.type = "button";
    btn.setAttribute("aria-expanded", "false");
    btn.innerHTML = `<span>Show achievements (${n})</span><i>↓</i>`;
    list.before(btn);
    btn.addEventListener("click", () => {
      const open = w.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", open);
      btn.firstChild.textContent = open ? "Hide achievements" : `Show achievements (${n})`;
      buildRoad();
      window.ScrollTrigger && ScrollTrigger.refresh();
    });
  });

  // desktop: pull each stop up beside the previous one (cards alternate sides, so they interleave)
  function staggerStops() {
    const cards = stops.filter((s) => s.classList.contains("stop"));
    const end = $(".road-end", roadmap);
    [...cards, end].forEach((s) => s && (s.style.marginTop = ""));
    if (innerWidth <= 860) return;
    const GAP = 36;
    for (let i = 1; i < cards.length; i++) {
      const prev = cards[i - 1], cur = cards[i], sameSide = cards[i - 2];
      let want = prev.offsetTop + prev.offsetHeight * 0.5;          // even steps between year markers
      if (sameSide) want = Math.max(want, sameSide.offsetTop + sameSide.offsetHeight + GAP); // clear the card on the same side
      cur.style.marginTop = Math.min(0, want - cur.offsetTop) + "px";
    }
    // finish line sits below whichever of the last two cards ends lower
    if (end && cards.length) {
      const bottom = Math.max(...cards.slice(-2).map((c) => c.offsetTop + c.offsetHeight));
      end.style.marginTop = Math.max(0, bottom + GAP - end.offsetTop) + "px";
    }
  }

  function buildRoad() {
    staggerStops();
    const box = roadmap.getBoundingClientRect();
    const nodes = [...$$(".stop__year", roadmap), $(".road-end__pin", roadmap)].map((n) => centerOf(n, box));
    const pts = [[nodes[0][0], 0], ...nodes];
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) {
      const [x1, y1] = pts[i - 1], [x2, y2] = pts[i], dy = (y2 - y1) * 0.55;
      d += ` C${x1},${y1 + dy} ${x2},${y2 - dy} ${x2},${y2}`;
    }
    road.svg.setAttribute("width", box.width);
    road.svg.setAttribute("height", box.height);
    road.svg.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
    [road.base, road.lane, road.prog].forEach((p) => p.setAttribute("d", d));
    road.len = road.prog.getTotalLength();
    road.prog.style.strokeDasharray = road.len;
    road.nodeY = nodes.map((n) => n[1]);
    setRoadProgress(road.progress);
  }
  function setRoadProgress(p) {
    road.progress = p;
    if (!road.len) return;
    road.prog.style.strokeDashoffset = road.len * (1 - p);
    const pt = road.prog.getPointAtLength(road.len * p);
    traveler.style.transform = `translate(${pt.x}px, ${pt.y}px)`;
    stops.forEach((st, i) => st.classList.toggle("is-active", pt.y >= road.nodeY[i] - 30));
  }
  buildRoad();
  window.addEventListener("resize", buildRoad);
  document.fonts?.ready.then(buildRoad);
  window.addEventListener("load", buildRoad);

  /* ---------- Certificate viewer ---------- */
  const C = "assets/certs/";
  const CERTS = {
    resume: { kicker: "Résumé · 2026", title: "Spandana N: Software Engineer & Full-Stack AI Engineer", c: "var(--pink)", docs: [
      { src: "resume.jpg", title: "Résumé", sub: "Software Engineer · Full-Stack AI Engineer · Bengaluru, India", link: "assets/Spandana_N_Resume.pdf", linkText: "Open PDF ↗", portrait: true, full: true },
    ] },
    sslc: { kicker: "Class 10 · 2020", title: "SSLC Marks Statement", c: "var(--yellow)", docs: [
      { src: "10th-sslc.jpg", title: "SSLC Marks Statement cum Certificate", sub: "Karnataka Secondary Education Examination Board · June/July 2020 · 561/625 (89.76%) · Grade A", portrait: true },
    ] },
    puc: { kicker: "Class 12 · 2022", title: "II PUC Certificate", c: "var(--orange)", docs: [
      { src: "12th-puc.jpg", title: "Pre-University Certificate (PCMB)", sub: "Department of Pre-University Education, Karnataka · April 2022 · 468/600 · First Class", portrait: true },
    ] },
    bca: { kicker: "BCA · 2022 – 2025 · KLE Technological University", title: "Degree & Semester Grade Cards", c: "var(--cyan)", docs: [
      { src: "bca-degree.jpg", title: "Provisional Degree Certificate", sub: "Bachelor of Computer Applications · June 2025 · CGPA 9.18 / 10", badge: "Degree", short: "Degree" },
      { src: "bca-sem1.jpg", title: "Semester 1 Grade Card", sub: "Odd semester · February 2023 · SGPA 8.70", short: "Sem 1" },
      { src: "bca-sem2.jpg", title: "Semester 2 Grade Card", sub: "Even semester · June 2023 · SGPA 9.30", short: "Sem 2" },
      { src: "bca-sem3.jpg", title: "Semester 3 Grade Card", sub: "Odd semester · January 2024 · SGPA 9.21", short: "Sem 3" },
      { src: "bca-sem4.jpg", title: "Semester 4 Grade Card", sub: "Even semester · June 2024 · SGPA 8.62", short: "Sem 4" },
      { src: "bca-sem5.jpg", title: "Semester 5 Grade Card", sub: "Odd semester · February 2025 · SGPA 9.36", short: "Sem 5" },
      { src: "bca-sem6.jpg", title: "Semester 6 Grade Card", sub: "Even semester · June 2025 · SGPA 10.00 (Industry Training & Project)", short: "Sem 6" },
    ] },
    mca: { kicker: "MCA · 2025 – 2027 · RV College of Engineering", title: "Semester Results", c: "var(--violet)",
      note: "🎓 Degree certificate will be added on completion in 2027.", docs: [
      { src: "mca-sem1.jpg", title: "Semester 1 Results", sub: "2024 scheme · CGPA 9.16 after semester 1", short: "Sem 1", portrait: true },
      { src: "mca-sem2.jpg", title: "Semester 2 Results", sub: "Academic year 2025–26 · cumulative CGPA 8.88 · 42 credits", short: "Sem 2" },
    ] },
  };
  /* ---------- Credential vault: data ---------- */
  const ISSUERS = {
    udemy: { name: "Udemy", short: "Udemy", mono: "UD", c: "var(--violet)" },
    hr: { name: "HackerRank", short: "HackerRank", mono: "HR", c: "var(--green)" },
    ms: { name: "Microsoft Learn", short: "Microsoft", mono: "MS", c: "var(--blue)" },
    cog: { name: "Cognifyz Technologies", short: "Cognifyz", mono: "CG", c: "var(--pink)" },
    cisco: { name: "Cisco Networking Academy", short: "Cisco", mono: "CI", c: "var(--cyan)" },
    hp: { name: "HP LIFE · HP Foundation", short: "HP LIFE", mono: "HP", c: "var(--violet)" },
    sl: { name: "Simplilearn SkillUp", short: "Simplilearn", mono: "SL", c: "var(--yellow)" },
    inf: { name: "Infosys Springboard", short: "Infosys", mono: "IN", c: "var(--orange)" },
  };
  // grouped by credential type (not topic); most relevant first inside each type
  const CRED_CATS = [["all", "All"], ["skill", "Skill certifications"], ["vendor", "Vendor certificates"], ["course", "Course completions"], ["platform", "Platform achievements"]];
  const KIND_SHORT = { skill: "Skill cert", vendor: "Vendor", course: "Course", platform: "Platform" };
  const KIND_LABEL = { skill: "Skill certification", vendor: "Vendor certificate", course: "Course completion", platform: "Platform achievement" };
  const CRED_ORDER = ["sql-hackerrank", "ml-ms", "python-cisco", "da-cisco", "aws-udemy", "dl-infosys", "react-infosys", "js-infosys", "java-infosys", "agile-infosys", "scrum-infosys", "infosec-infosys", "bigdata-sl", "hadoop-sl", "ds-hp", "azure-mlsa", "copilot-mlsa"];
  const CRED_KIND = { "sql-hackerrank": "skill", "ml-ms": "vendor", "python-cisco": "vendor", "da-cisco": "vendor", "azure-mlsa": "platform", "copilot-mlsa": "platform" };
  const CREDS = [
    { id: "python-cisco", logo: "python-original.svg", short: "Python Essentials 1", cat: "eng", is: "cisco", title: "Python Essentials 1", date: "Mar 2024",
      points: ["Design, debug and refactor Python 3 programs", "Think algorithmically to break down problems", "Use the standard library, functions and exceptions well"] },
    { id: "java-infosys", logo: "java-original.svg", short: "Programming using Java", cat: "eng", is: "inf", title: "Programming using Java", date: "Feb 2024",
      points: ["Object-oriented design: classes, inheritance, polymorphism", "Collections, exceptions and clean code structure", "Writing and testing structured Java programs"] },
    { id: "js-infosys", logo: "javascript-original.svg", short: "JavaScript Essentials", cat: "eng", is: "inf", title: "JavaScript Essentials", date: "Oct 2026",
      points: ["Core JavaScript: variables, functions, arrays and objects", "DOM manipulation and event handling in the browser", "Asynchronous code with callbacks, promises and async/await"] },
    { id: "react-infosys", logo: "react-original.svg", short: "React with Redux", cat: "eng", is: "inf", title: "React with Redux Tutorials", date: "Oct 2026",
      points: ["Building UIs from reusable React components", "Managing state and props, and lifting state up", "Predictable app-wide state with Redux store, actions and reducers"] },
    { id: "sql-hackerrank", logo: "cred-sql.svg", short: "SQL (Basic) · Skill Test", cat: "data", is: "hr", title: "SQL (Basic) Skill Certification", date: "Sep 2025",
      points: ["Passed HackerRank's timed, proctored SQL skill test", "Filtering, joins, grouping and aggregate queries", "Writing correct queries quickly under time pressure"] },
    { id: "aws-udemy", logo: "aws.svg", short: "AWS Fundamentals", cat: "cloud", is: "udemy", title: "AWS Fundamentals with 2 Projects", date: "Jun 2026", verify: "https://ude.my/UC-cc141274-f9cc-4f9c-8c78-cbc821be4162",
      points: ["Core AWS building blocks: compute, storage, networking and IAM", "Built 2 hands-on cloud projects end to end", "23.5 hours of cloud architecture fundamentals"] },
    { id: "azure-mlsa", logo: "azure-original.svg", short: "Azure Fundamentals", cat: "cloud", is: "ms", title: "Azure Fundamentals Cloud Skill Challenge", date: "2024",
      points: ["Cloud models: IaaS, PaaS, SaaS, public and hybrid cloud", "Core Azure compute, storage and networking services", "Security, governance and pricing basics on Azure"] },
    { id: "agile-infosys", logo: "cred-agile.svg", short: "Software Eng. & Agile", cat: "eng", is: "inf", title: "Software Engineering & Agile Development", date: "Feb 2024",
      points: ["The SDLC from requirements to maintenance", "Agile and Scrum: sprints, stand-ups and user stories", "Testing and quality practices that keep teams fast"] },
    { id: "scrum-infosys", logo: "cred-scrum.svg", short: "Scrum in Practice", cat: "eng", is: "inf", title: "Scrum In Practice", date: "Feb 2024",
      points: ["Scrum roles: Product Owner, Scrum Master and team", "Running sprints, planning, stand-ups and retrospectives", "Managing backlogs and delivering in small increments"] },
    { id: "copilot-mlsa", logo: "githubcopilot-original.svg", short: "Exploring GitHub Copilot", cat: "cloud", is: "ms", title: "Exploring GitHub Copilot", date: "May 2024",
      points: ["Pair programming with an AI coding assistant", "Prompting for code, tests and documentation", "Reviewing AI suggestions instead of trusting them blindly"] },
    { id: "ml-ms", logo: "scikitlearn-original.svg", short: "ML Fundamentals", cat: "cloud", is: "ms", title: "Fundamentals of Machine Learning", date: "Self-paced", noDoc: true,
      points: ["Regression, classification and clustering", "Training, validating and evaluating models", "How ML models move from data to predictions"] },
    { id: "dl-infosys", logo: "tensorflow-original.svg", short: "Deep Learning", cat: "cloud", is: "inf", title: "Deep Learning for Developers", date: "Oct 2026",
      points: ["How neural networks learn: layers, activations and backpropagation", "CNNs for images and RNNs for sequences", "Training, tuning and evaluating deep learning models"] },
    { id: "bigdata-sl", logo: "apachespark-original.svg", short: "Big Data Tools", cat: "data", is: "sl", title: "Introduction to Big Data Tools", date: "Aug 2024",
      points: ["What makes data “big” and why it needs new tools", "Overview of the Hadoop and Spark ecosystems", "When distributed processing is the right choice"] },
    { id: "hadoop-sl", logo: "hadoop-original.svg", short: "Hadoop Components", cat: "data", is: "sl", title: "Components of Hadoop", date: "Oct 2024",
      points: ["HDFS: distributed storage and replication", "MapReduce and YARN for parallel processing", "Where Hive, Pig and HBase fit in the stack"] },
    { id: "da-cisco", logo: "cisco-da-badge.png", short: "Data Analytics Essentials", cat: "data", is: "cisco", title: "Data Analytics Essentials", date: "Oct 2024",
      points: ["How the analytics process turns data into value", "Clean, transform and analyse data with statistics", "Hands-on labs in Excel, SQL and Tableau"] },
    { id: "ds-hp", logo: "pandas-original.svg", short: "Data Science & Analytics", cat: "data", is: "hp", title: "Data Science & Analytics", date: "Nov 2024",
      points: ["Leading data science practices, methods and tools", "Benefits and challenges of data-driven decisions", "The core skills a data career needs"] },
    { id: "infosec-infosys", logo: "cred-security.svg", short: "Information Security", cat: "eng", is: "inf", title: "Fundamentals of Information Security", date: "Sep 2024",
      points: ["Confidentiality, integrity, availability (the CIA triad)", "Common threats, from malware to phishing", "Everyday secure practices for code and accounts"] },
  ];
  // register every credential (plus two achievement certificates) with the full-size viewer
  CREDS.forEach((cr) => {
    if (cr.noDoc) return;
    const is = ISSUERS[cr.is];
    const docs = [{ src: `cred/${cr.id}.jpg`, title: cr.title, sub: `${is.name} · ${cr.date}`, portrait: cr.portrait, short: "Certificate" }];
    if (cr.extra) docs.push({ src: `cred/${cr.extra.id}.jpg`, title: cr.extra.title, sub: cr.extra.sub, portrait: cr.extra.portrait, short: "Offer letter" });
    CERTS["cred-" + cr.id] = { kicker: `${is.name} · ${cr.date}`, title: cr.title, c: is.c, docs };
  });
  CERTS.agratha = { kicker: "Agratha 2K24 · National-level techno-cultural fest · April 2024", title: "1st Prize · Paper Presentation", c: "var(--yellow)",
    docs: [{ src: "cred/agratha.jpg", title: "Certificate of Merit: 1st Prize in Paper Presentation", sub: "A.G.M Rural College of Engineering & Technology, Varur · 29–30 April 2024" }] };
  CERTS.joirem = { kicker: "JOIREM · International journal · ISSN (O) 3107-6696", title: "Certificate of Publication", c: "var(--green)",
    docs: [{ src: "cred/joirem.jpg", title: "A Controlled and Efficiency-Aware Transfer Learning Framework for Multi-Class Weather Scene Recognition Under Adverse Visual Conditions", sub: "Journal Publication of International Research for Engineering and Management (JOIREM)" }] };
  CERTS.cis2024 = { kicker: "CIS 2024 · CHRIST University, Bengaluru · Springer", title: "Certificate of Presentation", c: "var(--blue)",
    docs: [{ src: "cred/cis2024.jpg", title: "5th Congress on Intelligent Systems (CIS 2024)", sub: "Paper: Swarm-Based Approaches for Network Security to Detect and Optimize DoS and DDoS Attack · 4–5 September 2024" }] };

  const modal = $("#certModal"), mBody = $("#certBody"), mIndex = $("#certIndex");
  let lastFocus = null, indexObserver = null;
  function openCerts(key) {
    const set = CERTS[key];
    if (!set) return;
    lastFocus = document.activeElement;
    modal.style.setProperty("--c", set.c);
    $("#certKicker").textContent = set.kicker;
    $("#certTitle").textContent = set.title;
    mBody.innerHTML = (set.note ? `<p class="cert-note">${set.note}</p>` : "") + set.docs.map((d, i) => `
      <figure class="cert-frame${d.portrait ? " cert-frame--portrait" : ""}${d.full ? " cert-frame--full" : ""}" id="cert-${i}">
        <div class="cert-frame__outer"><div class="cert-frame__mat"><img src="${C}${d.src}" alt="${d.title}" loading="${i < 2 ? "eager" : "lazy"}" /></div></div>
        <figcaption>
          <span class="cert-frame__num">${String(i + 1).padStart(2, "0")}</span>
          ${d.badge ? `<span class="cert-frame__badge">★ ${d.badge}</span>` : ""}
          <strong>${d.title}</strong>
          <a href="${d.link || C + d.src}" target="_blank" rel="noopener">${d.linkText || "Open full size ↗"}</a>
          <span class="sub">${d.sub}</span>
        </figcaption>
      </figure>`).join("");
    mIndex.innerHTML = set.docs.length > 1 ? set.docs.map((d, i) => `<button data-i="${i}">${d.short || d.title}</button>`).join("") : "";
    mIndex.style.display = set.docs.length > 1 ? "" : "none";
    const btns = $$("button", mIndex);
    btns.forEach((b) => b.addEventListener("click", () => {
      const fig = $(`#cert-${b.dataset.i}`, mBody);
      mBody.scrollTo({ top: fig.offsetTop - mBody.offsetTop - 10, behavior: "smooth" });
    }));
    indexObserver?.disconnect();
    if (btns.length) {
      btns[0].classList.add("is-active");
      indexObserver = new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          if (en.isIntersecting) {
            const i = en.target.id.split("-")[1];
            btns.forEach((b) => b.classList.toggle("is-active", b.dataset.i === i));
            btns[i].scrollIntoView({ block: "nearest", inline: "center" });
          }
        });
      }, { root: mBody, rootMargin: "-30% 0px -60% 0px" });
      $$(".cert-frame", mBody).forEach((f) => indexObserver.observe(f));
    }
    mBody.scrollTop = 0;
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    document.body.classList.add("modal-open");
    lenis?.stop();
    setTimeout(() => $(".cert-modal__close", modal).focus(), 50);
  }
  function closeCerts() {
    if (!modal.classList.contains("is-open")) return;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
    document.body.classList.remove("modal-open");
    lenis?.start();
    lastFocus?.focus();
  }
  $$("[data-certs]").forEach((b) => b.addEventListener("click", () => openCerts(b.dataset.certs)));

  CREDS.forEach((c) => { c.cat = CRED_KIND[c.id] || "course"; });
  CREDS.sort((a, b) => CRED_ORDER.indexOf(a.id) - CRED_ORDER.indexOf(b.id));
  /* ---------- Credential vault: UI ---------- */
  (() => {
    const list = $("#credList"), view = $("#credView");
    if (!list || !view) return;
    const img = $("#credImg"), ph = $("#credPh"), frame = $("#credFrame");
    const pad = (n) => String(n).padStart(2, "0");
    let current = -1, pointer = "mouse";
    list.innerHTML = CREDS.map((cr, i) => {
      const is = ISSUERS[cr.is];
      return `<button class="vtile" data-i="${i}" data-cat="${cr.cat}" style="--c:${is.c}" data-cursor="${cr.noDoc ? "" : "View"}">
        <span class="vtile__logo"><img src="assets/icons/${cr.logo}" alt="" loading="lazy" /></span>
        <span class="vtile__txt"><strong>${cr.short || cr.title}</strong><em>${KIND_SHORT[cr.cat]} · ${is.short} · ${cr.date}</em></span>
        <span class="vtile__arrow" aria-hidden="true">→</span><span class="vtile__num">${pad(i + 1)}</span></button>`;
    }).join("");
    const tiles = $$(".vtile", list);
    $("#credFilters").innerHTML = CRED_CATS.map(([k, label], i) => {
      const n = k === "all" ? CREDS.length : CREDS.filter((c) => c.cat === k).length;
      return `<button class="vfilter${i ? "" : " is-active"}" data-cat="${k}">${label}<i>${n}</i></button>`;
    }).join("");
    function show(i) {
      if (i === current) return;
      current = i;
      const cr = CREDS[i], is = ISSUERS[cr.is];
      tiles.forEach((t, k) => t.classList.toggle("is-active", k === i));
      view.style.setProperty("--c", is.c);
      $("#credCount").textContent = `${pad(i + 1)} / ${pad(CREDS.length)}`;
      $("#credIssuer").textContent = is.name;
      $("#credDate").textContent = `${KIND_LABEL[cr.cat]} · ${cr.date}`;
      $("#credTitle").textContent = cr.title;
      $("#credPoints").innerHTML = cr.points.map((p) => `<li>${p}</li>`).join("");
      const verify = $("#credVerify");
      verify.hidden = !cr.verify;
      if (cr.verify) verify.href = cr.verify;
      $("#credOpen").hidden = !!cr.noDoc;
      frame.classList.toggle("is-portrait", !!cr.portrait);
      frame.classList.toggle("is-nodoc", !!cr.noDoc);
      if (cr.noDoc) {
        img.removeAttribute("src");
        ph.innerHTML = `<span class="vview__ph-mono"><img src="assets/icons/${cr.logo}" alt="" /></span><strong>${cr.title}</strong><em>${is.name}</em><small>Listed on my résumé · copy available on request</small>`;
      } else {
        img.src = `${C}cred/${cr.id}-sm.jpg`;
        img.alt = `${cr.title} certificate, ${is.name}`;
      }
      view.classList.remove("is-swap");
      void view.offsetWidth;
      view.classList.add("is-swap");
    }
    const openCurrent = () => { const cr = CREDS[current]; if (cr && !cr.noDoc) openCerts("cred-" + cr.id); };
    tiles.forEach((t) => {
      const i = +t.dataset.i;
      t.addEventListener("pointerdown", (e) => { pointer = e.pointerType; });
      t.addEventListener("mouseenter", () => show(i));
      t.addEventListener("focus", () => show(i));
      t.addEventListener("click", () => {
        const wasActive = current === i;
        show(i);
        if (pointer === "mouse" || wasActive) openCurrent();
        pointer = "mouse";
      });
    });
    $("#credOpen").addEventListener("click", openCurrent);
    $$(".vfilter").forEach((f) => f.addEventListener("click", () => {
      $$(".vfilter").forEach((x) => x.classList.toggle("is-active", x === f));
      const cat = f.dataset.cat;
      let first = -1;
      tiles.forEach((t, k) => {
        const on = cat === "all" || t.dataset.cat === cat;
        t.classList.toggle("is-dim", !on);
        t.tabIndex = on ? 0 : -1;
        if (on && first < 0) first = k;
      });
      if (cat !== "all" && first >= 0) show(first);
    }));
    show(0);
    // warm the cache for instant hover previews once the section is near
    const warm = new IntersectionObserver((en) => {
      if (!en[0].isIntersecting) return;
      CREDS.forEach((cr) => { if (!cr.noDoc) new Image().src = `${C}cred/${cr.id}-sm.jpg`; });
      warm.disconnect();
    }, { rootMargin: "800px" });
    warm.observe(list);
  })();
  $$("[data-close]", modal).forEach((b) => b.addEventListener("click", closeCerts));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeCerts(); });

  /* ---------- Why-hire tracker: hover / tap a point to show its card ---------- */
  (() => {
    const steps = $$(".why-step"), panels = $$(".why-stage .why-card"), line = $(".why-steps__line i");
    if (!steps.length) return;
    let current = 0, timer = null, userTook = false;
    const show = (i) => {
      current = i;
      steps.forEach((s, k) => { s.classList.toggle("is-active", k === i); s.setAttribute("aria-selected", String(k === i)); });
      panels.forEach((p, k) => {
        const on = k === i;
        p.classList.toggle("is-active", on);
        if (on) { p.classList.remove("is-in"); void p.offsetWidth; p.classList.add("is-in"); }
      });
      line.style.setProperty("--p", i / (steps.length - 1));
    };
    const stopAuto = () => { userTook = true; clearInterval(timer); };
    steps.forEach((s, i) => {
      s.addEventListener("mouseenter", () => { stopAuto(); show(i); });
      s.addEventListener("focus", () => { stopAuto(); show(i); });
      s.addEventListener("click", () => { stopAuto(); show(i); });
    });
    show(0);
    if (!reduceMotion) {
      const tracker = $(".why-tracker");
      new IntersectionObserver(([en]) => {
        clearInterval(timer);
        if (en.isIntersecting && !userTook) timer = setInterval(() => show((current + 1) % steps.length), 4200);
      }, { threshold: 0.4 }).observe(tracker);
    }
  })();

  /* ---------- Promise list: hover / focus / tap opens a point ---------- */
  (() => {
    const pts = $$(".vpoint");
    const open = (el) => pts.forEach((p) => p.classList.toggle("is-open", p === el));
    pts.forEach((p) => {
      p.addEventListener("mouseenter", () => open(p));
      p.addEventListener("focus", () => open(p));
      p.addEventListener("click", () => open(p));
    });
  })();

  /* ---------- Living background + per-section atmosphere ---------- */
  (() => {
    const world = $("#world");
    if (!world) return;
    const THEMES = {
      hero: ["#a78bfa", "#f472b6", "#22d3ee"],
      about: ["#a78bfa", "#f472b6", "#60a5fa"],
      education: ["#facc15", "#fb923c", "#f472b6"],
      experience: ["#22d3ee", "#60a5fa", "#a78bfa"],
      skills: ["#4ade80", "#22d3ee", "#60a5fa"],
      projects: ["#f472b6", "#a78bfa", "#fb923c"],
      research: ["#60a5fa", "#f472b6", "#4ade80"],
      certifications: ["#60a5fa", "#22d3ee", "#a78bfa"],
      contact: ["#a78bfa", "#f472b6", "#fb923c"],
    };
    // seams, watermark numbers and corner glows for every content section
    $$("main section[id]").forEach((sec, i) => {
      if (sec.id === "hero") return;
      const t = THEMES[sec.id] || THEMES.about;
      sec.style.setProperty("--sec", t[0]);
      const num = $(".eyebrow span", sec)?.textContent.trim();
      sec.insertAdjacentHTML("afterbegin",
        `<span class="seam" aria-hidden="true"></span>` +
        `<span class="sec-glow sec-glow--${i % 2 ? "l" : "r"}" aria-hidden="true"></span>` +
        (num ? `<span class="sec-num" aria-hidden="true">${num}</span>` : ""));
    });
    // pulsing nodes on grid intersections
    const nodes = $("#worldNodes"), G = 72;
    if (nodes) {
      const cols = Math.ceil(innerWidth / G), rows = Math.ceil(innerHeight / G) + 1;
      let html = "";
      for (let k = 0; k < 16; k++) {
        const x = (1 + Math.floor(Math.random() * (cols - 1))) * G, y = Math.floor(Math.random() * rows) * G;
        html += `<i style="left:${x}px;top:${y}px;animation-delay:${(Math.random() * 6).toFixed(2)}s;animation-duration:${(5 + Math.random() * 4).toFixed(2)}s"></i>`;
      }
      nodes.innerHTML = html;
    }
    // colour follows the section in the middle of the screen
    const setTheme = (id) => {
      const t = THEMES[id];
      if (!t) return;
      world.style.setProperty("--w1", t[0]);
      world.style.setProperty("--w2", t[1]);
      world.style.setProperty("--w3", t[2]);
    };
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.isIntersecting) setTheme(en.target.id); });
    }, { rootMargin: "-45% 0px -45% 0px" });
    $$("main section[id]").forEach((s) => io.observe(s));
    // grid parallax + cursor spotlight (one rAF per frame at most)
    let mx = innerWidth / 2, my = innerHeight * 0.4, queued = false;
    const paint = () => {
      queued = false;
      world.style.setProperty("--gy", `${-((scrollY * 0.18) % G)}px`);
      world.style.setProperty("--mx", `${mx}px`);
      world.style.setProperty("--my", `${my}px`);
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(paint); } };
    addEventListener("scroll", queue, { passive: true });
    if (finePointer) addEventListener("pointermove", (e) => { mx = e.clientX; my = e.clientY; queue(); }, { passive: true });
    paint();
  })();

  /* ---------- Research: stack of papers ---------- */
  (() => {
    const stage = $("#paperStage");
    if (!stage) return;
    const papers = $$(".paper", stage), items = $$(".lab__item"), n = papers.length;
    let active = 0, timer = null, inView = false, paused = false;
    function show(i) {
      active = (i + n) % n;
      papers.forEach((p, k) => p.dataset.pos = String((k - active + n) % n));
      items.forEach((b, k) => b.classList.toggle("is-active", k === active));
      // restart the progress bar on the active item
      items.forEach((b) => b.classList.remove("is-timing"));
      if (!paused && inView && !reduceMotion) { void items[active].offsetWidth; items[active].classList.add("is-timing"); }
    }
    const stop = () => { clearInterval(timer); timer = null; };
    const start = () => { stop(); if (paused || !inView || reduceMotion) return; timer = setInterval(() => show(active + 1), 6500); show(active); };
    items.forEach((b) => {
      const i = +b.dataset.i;
      b.addEventListener("mouseenter", () => { paused = true; stop(); show(i); });
      b.addEventListener("focus", () => { paused = true; stop(); show(i); });
      b.addEventListener("click", () => { paused = true; stop(); show(i); });
    });
    papers.forEach((p) => p.addEventListener("click", (e) => {
      if (p.dataset.pos !== "0" && !e.target.closest("button")) { paused = true; stop(); show(+p.dataset.i); }
    }));
    // gentle tilt of the front sheet
    if (finePointer) {
      stage.addEventListener("pointermove", (e) => {
        const r = stage.getBoundingClientRect();
        stage.style.setProperty("--tx", ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
        stage.style.setProperty("--ty", ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
      });
      stage.addEventListener("pointerleave", () => { stage.style.setProperty("--tx", 0); stage.style.setProperty("--ty", 0); });
    }
    new IntersectionObserver((en) => { inView = en[0].isIntersecting; inView ? start() : stop(); }, { threshold: 0.35 }).observe(stage);
    show(0);
  })();

  /* ---------- Experience metrics: fill bars and ring gauges when in view ---------- */
  (() => {
    const xm = $("#xMetrics");
    if (!xm) return;
    if (reduceMotion || !("IntersectionObserver" in window)) { xm.classList.add("is-on"); return; }
    const io = new IntersectionObserver((en) => { if (en[0].isIntersecting) { xm.classList.add("is-on"); io.disconnect(); } }, { threshold: 0.3 });
    io.observe(xm);
  })();

  /* ---------- Experience: interactive lineage explorer ---------- */
  (() => {
    const canvas = $("#lxCanvas"), svg = $("#lxEdges"), meta = $("#lxMeta"), graph = $("#lxGraph");
    if (!canvas) return;
    const ICON = { glue: "aws-glue.svg", lambda: "aws-lambda.svg", s3: "aws-s3.svg", ddb: "aws-dynamodb.svg", apigw: "aws-apigateway.svg", sfn: "aws-stepfunctions.svg", appflow: "aws-appflow.svg", repo: "github-original.svg" };
    const LEVELS = {
      job: {
        start: "tx", demo: ["tx", "raw", "ddb", "lam"],
        nodes: [
          { id: "appflow", svc: "appflow", name: "salesforce_orders", type: "Amazon AppFlow", x: 9, y: 16, meta: { Kind: "Source flow", Schedule: "Hourly", Writes: "s3://raw/orders/" } },
          { id: "api", svc: "apigw", name: "POST /orders", type: "API Gateway", x: 9, y: 60, meta: { Kind: "REST endpoint", Integration: "Lambda proxy" } },
          { id: "raw", svc: "s3", name: "raw/orders", type: "Amazon S3", x: 30, y: 16, meta: { Format: "JSON", Partitioning: "By day" } },
          { id: "lam", svc: "lambda", name: "validate_order", type: "AWS Lambda", x: 30, y: 60, meta: { Runtime: "Python", Reads: "API payload", Writes: "raw/orders, order_status" } },
          { id: "tx", svc: "glue", name: "orders_transform", type: "AWS Glue job", x: 52, y: 38, meta: { Engine: "PySpark", Reads: "raw/orders", Writes: "curated/orders, order_status", "SDK": "Injected automatically" } },
          { id: "sfn", svc: "sfn", name: "nightly_orders", type: "Step Functions", x: 52, y: 86, meta: { Kind: "Orchestrator", Triggers: "orders_transform", Schedule: "Daily" } },
          { id: "cur", svc: "s3", name: "curated/orders", type: "Amazon S3", x: 73, y: 16, meta: { Format: "Parquet", Consumers: "revenue_report" } },
          { id: "ddb", svc: "ddb", name: "order_status", type: "DynamoDB table", x: 73, y: 60, meta: { "Partition key": "order_key", "Read by": "Order APIs" } },
          { id: "rep", svc: "glue", name: "revenue_report", type: "AWS Glue job", x: 91, y: 38, meta: { Engine: "PySpark", Reads: "curated/orders", Output: "Finance reporting" } },
        ],
        edges: [["appflow", "raw"], ["api", "lam"], ["lam", "raw"], ["lam", "ddb"], ["raw", "tx"], ["sfn", "tx", "orch"], ["tx", "cur"], ["tx", "ddb"], ["cur", "rep"]],
      },
      repo: {
        start: "etl", demo: ["etl", "api", "rep"],
        nodes: [
          { id: "ing", svc: "repo", name: "ingest-flows", type: "Repository", x: 11, y: 24, meta: { Contains: "AppFlow flow definitions", Workloads: "4" } },
          { id: "api", svc: "repo", name: "orders-api", type: "Repository", x: 11, y: 70, meta: { Contains: "API Gateway + Lambda", Language: "Python" } },
          { id: "etl", svc: "repo", name: "orders-etl", type: "Repository", x: 40, y: 47, meta: { Contains: "Glue jobs + Step Functions", Language: "PySpark", "Lineage SDK": "Onboarded via PR" } },
          { id: "rep", svc: "repo", name: "reporting-jobs", type: "Repository", x: 68, y: 24, meta: { Contains: "Reporting Glue jobs", Language: "PySpark" } },
          { id: "sts", svc: "repo", name: "status-service", type: "Repository", x: 68, y: 70, meta: { Contains: "DynamoDB access layer", Language: "Python" } },
          { id: "fin", svc: "repo", name: "finance-dashboards", type: "Repository", x: 90, y: 24, meta: { Contains: "Dashboard datasets", Consumers: "Finance" } },
        ],
        edges: [["ing", "etl"], ["api", "etl"], ["api", "sts"], ["etl", "rep"], ["etl", "sts"], ["rep", "fin"]],
      },
      column: {
        start: "usd", demo: ["usd", "cid", "date"],
        tables: [["raw/orders", 12], ["curated/orders", 50], ["revenue_report", 87]],
        nodes: [
          { id: "oid", g: "Aa", name: "order_id", type: "raw/orders · string", x: 12, y: 22, meta: { Type: "string" } },
          { id: "cid", g: "Aa", name: "cust_id", type: "raw/orders · string", x: 12, y: 37, meta: { Type: "string" } },
          { id: "amt", g: "#", name: "amt", type: "raw/orders · decimal", x: 12, y: 52, meta: { Type: "decimal" } },
          { id: "cur", g: "Aa", name: "currency", type: "raw/orders · string", x: 12, y: 67, meta: { Type: "string (ISO 4217)" } },
          { id: "ts", g: "⏱", name: "ts", type: "raw/orders · timestamp", x: 12, y: 82, meta: { Type: "timestamp" } },
          { id: "key", g: "Aa", name: "order_key", type: "curated/orders · string", x: 50, y: 25, meta: { Type: "string", Transform: "hash(order_id)" } },
          { id: "ckey", g: "Aa", name: "customer_key", type: "curated/orders · string", x: 50, y: 43, meta: { Type: "string", Transform: "lookup(cust_id)" } },
          { id: "usd", g: "#", name: "amount_usd", type: "curated/orders · decimal", x: 50, y: 61, meta: { Type: "decimal", Transform: "amt × fx_rate(currency)", Job: "orders_transform" } },
          { id: "date", g: "⏱", name: "order_date", type: "curated/orders · date", x: 50, y: 79, meta: { Type: "date", Transform: "to_date(ts)" } },
          { id: "rev", g: "#", name: "daily_revenue", type: "revenue_report · decimal", x: 87, y: 40, meta: { Type: "decimal", Transform: "sum(amount_usd) by order_date", Job: "revenue_report" } },
          { id: "cnt", g: "#", name: "order_count", type: "revenue_report · integer", x: 87, y: 64, meta: { Type: "integer", Transform: "count(order_key) by order_date" } },
        ],
        edges: [["oid", "key"], ["cid", "ckey"], ["amt", "usd"], ["cur", "usd"], ["ts", "date"], ["usd", "rev"], ["date", "rev"], ["key", "cnt"], ["date", "cnt"]],
      },
    };
    let level = "job", mode = "impact", sel = null, demoTimer = null, touched = false, inView = false;
    const icon = (n) => n.svc ? `<img src="assets/icons/${ICON[n.svc]}" alt="" />` : `<span class="lx__glyph">${n.g}</span>`;
    const walk = (start, edges, dir) => {
      const out = new Set(), q = [start];
      while (q.length) {
        const cur = q.shift();
        edges.forEach(([a, b]) => {
          const [from, to] = dir === "down" ? [a, b] : [b, a];
          if (from === cur && !out.has(to)) { out.add(to); q.push(to); }
        });
      }
      return out;
    };
    function render() {
      const L = LEVELS[level];
      $$(".lx__node, .lx__table", canvas).forEach((n) => n.remove());
      (L.tables || []).forEach(([t, x]) => canvas.insertAdjacentHTML("beforeend", `<span class="lx__table" style="left:${x}%;top:3%">${t}</span>`));
      L.nodes.forEach((n) => canvas.insertAdjacentHTML("beforeend",
        `<button class="lx__node" data-id="${n.id}" style="left:${n.x}%;top:${n.y}%">${icon(n)}<span><b>${n.name}</b><small>${n.type}</small></span></button>`));
      $$(".lx__node", canvas).forEach((b) => b.addEventListener("click", () => { touched = true; stopDemo(); select(b.dataset.id); }));
      drawEdges();
      select(L.start);
    }
    function drawEdges() {
      const L = LEVELS[level], w = canvas.clientWidth, h = canvas.clientHeight;
      svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      const pos = Object.fromEntries(L.nodes.map((n) => [n.id, [n.x / 100 * w, n.y / 100 * h]]));
      svg.innerHTML = L.edges.map(([a, b, k]) => {
        const [x1, y1] = pos[a], [x2, y2] = pos[b], mx = (x1 + x2) / 2;
        const d = `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
        return `<path class="lx__edge${k === "orch" ? " lx__edge--orch" : ""}" data-a="${a}" data-b="${b}" d="${d}"/><path class="lx__flow" data-a="${a}" data-b="${b}" d="${d}"/>`;
      }).join("");
      if (sel) highlight();
    }
    function highlight() {
      const L = LEVELS[level];
      const up = walk(sel, L.edges, "up"), down = walk(sel, L.edges, "down");
      const showUp = mode === "root", set = showUp ? up : down;
      graph.classList.add("has-sel");
      $$(".lx__node", canvas).forEach((b) => {
        const id = b.dataset.id;
        b.classList.toggle("is-sel", id === sel);
        b.classList.toggle("is-up", showUp && up.has(id));
        b.classList.toggle("is-down", !showUp && down.has(id));
      });
      $$("path", svg).forEach((p) => {
        const a = p.dataset.a, b = p.dataset.b;
        const on = showUp ? (set.has(a) && (b === sel || set.has(b))) : ((a === sel || set.has(a)) && set.has(b));
        p.classList.toggle("is-up", on && showUp);
        p.classList.toggle("is-down", on && !showUp);
      });
      const n = L.nodes.find((x) => x.id === sel), name = (id) => L.nodes.find((x) => x.id === id).name;
      const chips = (s) => s.size ? [...s].map((id) => `<span>${name(id)}</span>`).join("") : `<em>none: this is an end of the graph</em>`;
      meta.innerHTML = `
        <div class="lx__mhead">${icon(n)}<div><b>${n.name}</b><small>${n.type}</small></div></div>
        <dl class="lx__kv">${Object.entries(n.meta).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}<dt>Level</dt><dd>${level === "repo" ? "Repository" : level === "job" ? "Job" : "Column"}</dd></dl>
        <div class="lx__dir lx__dir--up"><p>↑ Upstream · ${up.size}</p><div>${chips(up)}</div></div>
        <div class="lx__dir lx__dir--down"><p>↓ Downstream · ${down.size}</p><div>${chips(down)}</div></div>`;
    }
    function select(id) { sel = id; highlight(); }
    const stopDemo = () => { clearInterval(demoTimer); demoTimer = null; };
    const startDemo = () => {
      stopDemo();
      if (touched || !inView || reduceMotion) return;
      let k = 0;
      demoTimer = setInterval(() => { const d = LEVELS[level].demo; k = (k + 1) % d.length; select(d[k]); }, 3200);
    };
    $$("#lxLevels button").forEach((b) => b.addEventListener("click", () => {
      $$("#lxLevels button").forEach((x) => x.classList.toggle("is-on", x === b));
      level = b.dataset.level; touched = true; stopDemo(); render();
    }));
    $$("#lxModes button").forEach((b) => b.addEventListener("click", () => {
      $$("#lxModes button").forEach((x) => x.classList.toggle("is-on", x === b));
      mode = b.dataset.mode; touched = true; stopDemo(); highlight();
    }));
    new ResizeObserver(drawEdges).observe(canvas);
    new IntersectionObserver((en) => { inView = en[0].isIntersecting; inView ? startDemo() : stopDemo(); }, { threshold: 0.3 }).observe(graph);
    render();
  })();

  /* ---------- About: engineering workflow steps through itself; hover takes over ---------- */
  (() => {
    const steps = $$("#mindFlow li");
    if (!steps.length) return;
    let i = 0, timer = null;
    const show = (n) => { i = n; steps.forEach((s, k) => { s.classList.toggle("is-on", k === n); s.classList.toggle("is-done", k < n); }); };
    const play = () => { stop(); if (!reduceMotion) timer = setInterval(() => show((i + 1) % steps.length), 2600); };
    const stop = () => { clearInterval(timer); timer = null; };
    steps.forEach((s, k) => { s.addEventListener("mouseenter", () => { stop(); show(k); }); s.addEventListener("click", () => { stop(); show(k); }); });
    $("#mindFlow").addEventListener("mouseleave", play);
    const io = new IntersectionObserver((en) => (en[0].isIntersecting ? play() : stop()), { threshold: 0.3 });
    io.observe($("#mindFlow"));
  })();

  /* ---------- About: interactive interview ---------- */
  (() => {
    const body = $("#chatBody"), qs = $("#chatQs");
    if (!body) return;
    const ANSWERS = {
      about: {
        q: 'Tell me about yourself.',
        a: `<p>I'm Spandana, a software engineer from Bengaluru who loves building products end to end. I'm pursuing my <b>MCA at RV College of Engineering</b> and working as a <b>Full Stack Engineer Intern at Eli Lilly</b>, where I build tools that help enterprise data teams work faster on AWS.</p><p>Before this I finished my BCA with a <b>9.18 CGPA</b>, published <b>three research papers</b>, and placed in the <b>top 2% of 150 teams</b> at a hackathon. What drives me is simple: I want the things I build to save people real time.</p>`,
      },
      strengths: {
        q: 'What are your strengths?',
        a: `<p>Three things. <b>I own my work</b>: I take a feature from the first design all the way to production, and I stay with it after release. <b>I learn fast</b>: I picked up new cloud and AI tools on the job and shipped real work with them. And <b>I explain things clearly</b>, whether I'm talking to engineers, business users or a conference audience.</p>`,
      },
      weakness: {
        q: "What's your weakness?",
        a: `<p>I can spend too long <b>polishing a solution on my own</b>. I now set a time limit and share an early version for feedback.</p>`,
      },
      hire: {
        q: 'Why should we hire you?',
        a: `<p>I <b>build across the stack</b> and stay with a feature after release, including the bugs. You get someone who cares whether it <b>actually works for users</b>.</p>`,
      },
      challenge: {
        q: 'Tell me about a challenge you solved.',
        a: `<p>At Eli Lilly, teams had to <b>add lineage SDK code to every Glue job by hand</b>. I automated onboarding with <b>static code analysis and automatic SDK injection</b>, which made onboarding <b>fully automated</b> without touching any business logic.</p>`,
      },
      conflict: {
        q: 'How do you handle disagreements in a team?',
        a: `<p>I first try to <b>understand the other view</b>, then compare both against what the user needs. If we're still stuck, I suggest a <b>small test</b>.</p>`,
      },
      pressure: {
        q: 'How do you handle deadlines and pressure?',
        a: `<p>I <b>break the work down</b>, build the must-haves first and <b>flag risks early</b>.</p>`,
      },
      future: {
        q: 'Where do you see yourself in five years?',
        a: `<p><b>Leading the design of AI products</b>, still hands-on with code, and helping newer engineers grow.</p>`,
      },
      tech: {
        q: 'What excites you in tech right now?',
        a: `<div class="chat__tags"><span>AI agents for real tasks</span><span>Optimised solutions</span><span>Research</span></div><p><b>AI agents that can complete real tasks.</b> What interests me most is making them reliable enough to trust. I also love <b>finding the optimised solution</b> to a hard problem, and <b>research</b>: digging into a question until I can prove the answer.</p>`,
      },
    };
    let busy = false;
    const scrollDown = () => body.scrollTo({ top: body.scrollHeight, behavior: reduceMotion ? "auto" : "smooth" });
    function ask(key) {
      if (busy || !ANSWERS[key]) return;
      busy = true;
      const { q, a } = ANSWERS[key];
      $(`[data-q="${key}"]`, qs)?.classList.add("is-asked");
      body.insertAdjacentHTML("beforeend", `<div class="msg msg--q"><p>${q}</p></div>`);
      body.insertAdjacentHTML("beforeend", `<div class="msg msg--a msg--typing"><img src="assets/avatar.jpg" alt="" /><div class="msg__bubble"><span class="dots"><i></i><i></i><i></i></span></div></div>`);
      scrollDown();
      setTimeout(() => {
        const t = body.lastElementChild;
        t.classList.remove("msg--typing");
        $(".msg__bubble", t).innerHTML = a;
        scrollDown();
        busy = false;
      }, reduceMotion ? 0 : 850);
    }
    $$("button", qs).forEach((b) => b.addEventListener("click", () => ask(b.dataset.q)));
    // start the conversation once the section is on screen
    const io = new IntersectionObserver((en) => {
      if (!en[0].isIntersecting) return;
      io.disconnect();
      ask("about");
      setTimeout(() => ask("strengths"), reduceMotion ? 0 : 1900);
    }, { threshold: 0.4 });
    io.observe(body);
  })();

  /* ---------- Fallback when GSAP is unavailable ---------- */
  if (!hasGSAP || reduceMotion) {
    $$("[data-count]").forEach((el) => (el.textContent = Number(el.dataset.count).toLocaleString("en-IN")));
    $$("[data-ring]").forEach((ring) => {
      const fg = $(".ring__fg", ring);
      fg.style.strokeDashoffset = 326.7 * (1 - parseFloat(ring.dataset.ring) / (parseFloat(ring.dataset.max) || 10));
    });
    setRoadProgress(1);
    return;
  }

  /* =========================================================
     GSAP scroll animations
     ========================================================= */
  gsap.registerPlugin(ScrollTrigger);

  // generic reveals
  ScrollTrigger.batch("[data-reveal]", {
    start: "top 88%",
    onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 1, ease: "power3.out", stagger: 0.08, overwrite: true }),
  });

  // periodic-table tiles pop in (CSS keyframes; avoids fighting the tiles' own transitions)
  $$(".pt").forEach((el) => el.classList.add("is-pre"));
  ScrollTrigger.batch(".pt", {
    start: "top 95%", once: true,
    onEnter: (batch) => batch.forEach((el, i) => { el.style.setProperty("--d", i * 14 + "ms"); el.classList.add("is-in"); }),
  });

  // split-word headings
  $$(".split-words").forEach((el) => {
    gsap.from($$(".word > span", el), {
      yPercent: 110, duration: 1, ease: "expo.out", stagger: 0.05,
      scrollTrigger: { trigger: el, start: "top 85%" },
    });
  });

  // counters
  $$("[data-count]").forEach((el) => {
    const end = Number(el.dataset.count);
    const obj = { v: 0 };
    gsap.to(obj, {
      v: end, duration: 2, ease: "power2.out",
      scrollTrigger: { trigger: el, start: "top 90%" },
      onUpdate: () => (el.textContent = Math.round(obj.v).toLocaleString("en-IN")),
    });
  });

  // GPA rings
  $$("[data-ring]").forEach((ring) => {
    gsap.to($(".ring__fg", ring), {
      strokeDashoffset: 326.7 * (1 - parseFloat(ring.dataset.ring) / (parseFloat(ring.dataset.max) || 10)),
      duration: 1.8, ease: "power3.out",
      scrollTrigger: { trigger: ring, start: "top 85%" },
    });
  });

  // hero parallax out
  gsap.to(".hero__content", {
    yPercent: -18, opacity: 0.2, ease: "none",
    scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true },
  });

  // marquee speed / skew on scroll velocity
  const track = $(".marquee__track");
  ScrollTrigger.create({
    trigger: ".marquee", start: "top bottom", end: "bottom top",
    onUpdate: (self) => {
      const v = gsap.utils.clamp(-12, 12, self.getVelocity() / 200);
      gsap.to(track, { skewX: -v, duration: 0.4, overwrite: true });
    },
  });

  // education roadmap: traveller drives along the road as you scroll
  ScrollTrigger.create({
    trigger: "#roadmap", start: "top 65%", end: "bottom 65%", scrub: 0.8,
    onUpdate: (self) => setRoadProgress(self.progress),
    onRefresh: (self) => { buildRoad(); setRoadProgress(self.progress); },
  });

  // horizontal projects (desktop only)
  if (!reduceMotion) gsap.utils.toArray(".sec-num").forEach((n) => {
    gsap.fromTo(n, { yPercent: -18 }, { yPercent: 28, ease: "none", scrollTrigger: { trigger: n.parentElement, start: "top bottom", end: "bottom top", scrub: true } });
  });
  // projects: centre-focus carousel (no scroll pinning — page scrolls freely)
  (() => {
    const stage = $("#pstage");
    if (!stage) return;
    const all = $$(".pslide", stage);
    const dotsEl = $("#pdots"), cur = $("#pcur"), tot = $("#ptot");
    const prev = $("#pprev"), next = $("#pnext");
    let slides = all.slice();
    const state = { p: 0 };
    let index = 0, desktop = false;
    const pad = (n) => String(n).padStart(2, "0");

    const buildDots = () => {
      dotsEl.innerHTML = "";
      slides.forEach((_, i) => {
        const d = document.createElement("button");
        d.setAttribute("aria-label", `Project ${i + 1}`);
        d.addEventListener("click", () => goTo(i));
        dotsEl.appendChild(d);
      });
      tot.textContent = pad(slides.length);
    };

    const setActive = (i) => {
      cur.textContent = pad(i + 1);
      $$("button", dotsEl).forEach((d, j) => d.classList.toggle("is-on", j === i));
      slides.forEach((s, j) => s.classList.toggle("is-center", j === i));
      prev.disabled = i <= 0;
      next.disabled = i >= slides.length - 1;
    };

    // stage height = tallest slide, capped so it fits the viewport
    const sizeStage = () => {
      if (!desktop) return;
      const tallest = Math.max(...slides.map((s) => s.offsetHeight));
      stage.style.height = Math.min(tallest + 8, Math.max(420, innerHeight - 200)) + "px";
    };

    const layout = (p) => {
      const stageH = stage.clientHeight;
      slides.forEach((s, i) => {
        const o = i - p, ao = Math.abs(o), dir = Math.sign(o);
        const w = s.offsetWidth, h = s.offsetHeight;
        const fit = Math.min(1, (stageH - 8) / h);
        const side = 0.46;
        const scale = fit * (ao < 1 ? 1 - ao * (1 - side) : Math.max(0.3, side - (ao - 1) * 0.08));
        const near = w * fit * 0.5 + w * fit * side * 0.5 + 28;
        const x = dir * (ao < 1 ? ao * near : near + (ao - 1) * w * fit * side * 0.42);
        const opacity = ao < 1 ? 1 - ao * 0.5 : Math.max(0, 0.5 - (ao - 1) * 0.35);
        gsap.set(s, { xPercent: -50, yPercent: -50, x, scale, opacity, zIndex: 100 - Math.round(ao * 10), filter: `saturate(${1 - Math.min(ao, 1) * 0.6})`, visibility: ao > 2.6 ? "hidden" : "visible" });
      });
    };

    const goTo = (i, instant) => {
      i = Math.max(0, Math.min(slides.length - 1, i));
      index = i;
      setActive(i);
      if (!desktop) { slides[i]?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" }); return; }
      gsap.killTweensOf(state);
      if (instant || reduceMotion) { state.p = i; layout(i); return; }
      gsap.to(state, { p: i, duration: 0.75, ease: "power3.out", onUpdate: () => layout(state.p) });
    };

    prev.addEventListener("click", () => goTo(index - 1));
    next.addEventListener("click", () => goTo(index + 1));
    all.forEach((s) => s.addEventListener("click", () => { if (desktop && !s.classList.contains("is-center")) goTo(slides.indexOf(s)); }));

    // keyboard: arrows while the section is on screen
    let inView = false;
    new IntersectionObserver(([e]) => (inView = e.isIntersecting), { threshold: 0.4 }).observe(stage);
    addEventListener("keydown", (e) => {
      if (!inView || /input|textarea/i.test(document.activeElement?.tagName || "")) return;
      if (e.key === "ArrowRight") { goTo(index + 1); e.preventDefault(); }
      if (e.key === "ArrowLeft") { goTo(index - 1); e.preventDefault(); }
    });

    // trackpad horizontal swipe (vertical wheel is left alone so the page scrolls)
    let wheelLock = 0;
    stage.addEventListener("wheel", (e) => {
      if (!desktop || Math.abs(e.deltaX) < Math.abs(e.deltaY) || Math.abs(e.deltaX) < 12) return;
      e.preventDefault();
      const now = Date.now();
      if (now - wheelLock < 450) return;
      wheelLock = now;
      goTo(index + (e.deltaX > 0 ? 1 : -1));
    }, { passive: false });

    // drag / swipe
    let startX = null, startP = 0, moved = false;
    stage.addEventListener("pointerdown", (e) => {
      if (!desktop || e.button !== 0 || e.target.closest("a, button")) return;
      startX = e.clientX; startP = state.p; moved = false;
      gsap.killTweensOf(state);
    });
    addEventListener("pointermove", (e) => {
      if (startX === null) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 6) { moved = true; stage.classList.add("is-drag"); }
      if (!moved) return;
      state.p = Math.max(-0.3, Math.min(slides.length - 0.7, startP - dx / (innerWidth * 0.45)));
      layout(state.p);
    });
    addEventListener("pointerup", () => {
      if (startX === null) return;
      startX = null;
      stage.classList.remove("is-drag");
      if (moved) goTo(Math.round(state.p));
    });
    stage.addEventListener("click", (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);

    $$(".pfilter button").forEach((b) => b.addEventListener("click", () => {
      $$(".pfilter button").forEach((x) => x.classList.toggle("is-on", x === b));
      const f = b.dataset.f;
      slides = all.filter((s) => f === "all" || s.dataset.cat === "all" || s.dataset.cat.split(" ").includes(f));
      all.forEach((s) => s.classList.toggle("is-hidden", !slides.includes(s)));
      buildDots();
      stage.scrollLeft = 0;
      sizeStage();
      goTo(0, true);
      ScrollTrigger.refresh();
    }));

    buildDots();
    const mm = gsap.matchMedia();
    mm.add("(min-width: 861px)", () => {
      desktop = true;
      sizeStage();
      goTo(index, true);
      const onResize = () => { sizeStage(); layout(state.p); };
      addEventListener("resize", onResize);
      addEventListener("load", onResize);
      return () => {
        desktop = false;
        removeEventListener("resize", onResize);
        stage.style.height = "";
        gsap.set(all, { clearProps: "all" });
      };
    });
    mm.add("(max-width: 860px)", () => {
      setActive(index);
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { index = slides.indexOf(e.target); setActive(index); } }), { root: stage, threshold: 0.6 });
      all.forEach((s) => io.observe(s));
      return () => io.disconnect();
    });
  })();

  // contact title
  gsap.from(".contact__title", {
    scale: 0.92, ease: "none",
    scrollTrigger: { trigger: ".contact", start: "top bottom", end: "top 30%", scrub: true },
  });

  window.addEventListener("load", () => ScrollTrigger.refresh());
  /* ---------- UI sounds: synthesised with Web Audio (no files), toggle in the nav ---------- */
  (() => {
    const btn = $("#soundToggle");
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!btn || !AC) { if (btn) btn.hidden = true; return; }
    let on = localStorage.getItem("sound") !== "off";
    let ctx = null, master = null, lastHover = 0;
    const init = () => {
      if (ctx) return ctx.state === "suspended" ? ctx.resume() : null;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    };
    const tone = (freq, dur, { type = "sine", vol = 0.08, to = null, delay = 0 } = {}) => {
      if (!on || !ctx || ctx.state !== "running") return;
      const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
    };
    const whoosh = () => {
      if (!on || !ctx || ctx.state !== "running") return;
      const t = ctx.currentTime, len = 0.32, buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = buf; f.type = "bandpass"; f.Q.value = 1.2;
      f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(2600, t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      src.connect(f); f.connect(g); g.connect(master); src.start(t);
    };
    const SFX = {
      hover: () => { const n = performance.now(); if (n - lastHover < 70) return; lastHover = n; tone(1900, 0.045, { vol: 0.025 }); },
      click: () => tone(620, 0.09, { type: "triangle", vol: 0.07, to: 320 }),
      chime: () => { tone(880, 0.22, { vol: 0.05 }); tone(1320, 0.3, { vol: 0.04, delay: 0.07 }); },
      whoosh,
    };
    const render = () => {
      btn.classList.toggle("is-off", !on);
      btn.setAttribute("aria-pressed", String(on));
      btn.setAttribute("aria-label", on ? "Turn sound off" : "Turn sound on");
    };
    render();
    // audio can only start after a user gesture
    ["pointerdown", "keydown"].forEach((ev) => window.addEventListener(ev, init, { passive: true }));
    btn.addEventListener("click", () => {
      init(); on = !on; localStorage.setItem("sound", on ? "on" : "off"); render();
      if (on) setTimeout(SFX.chime, 30);
    });
    const SEL = "a, button, .vtile, .pslide:not(.is-active), [role=tab]";
    const isFilter = (el) => el.closest(".pfilter, .vfilter, .stk__lv, .wins__more");
    const isSlide = (el) => el.closest("#pprev, #pnext, .pdots button, .pslide:not(.is-active)");
    document.addEventListener("pointerover", (e) => {
      if (e.pointerType !== "mouse") return;
      const el = e.target.closest(SEL);
      if (el && !el.contains(e.relatedTarget)) SFX.hover();
    });
    document.addEventListener("click", (e) => {
      const el = e.target.closest(SEL);
      if (!el || el === btn || btn.contains(el)) return;
      if (isSlide(el)) SFX.whoosh(); else if (isFilter(el)) SFX.chime(); else SFX.click();
    });
    // arrow keys / drag on the project carousel
    document.addEventListener("keydown", (e) => { if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && document.activeElement?.closest?.("#projects, body")) {
      const r = $("#pstage")?.getBoundingClientRect(); if (r && r.top < innerHeight && r.bottom > 0) SFX.whoosh(); } });
  })();
})();
