/* Lakes Region AI: the talking owl.
   Tap to talk and it's a hands-free voice conversation; type and the owl answers in text
   (with a "Hear it" button). Settings live in catalog.js under "owl". With no endpoint set,
   the owl runs a short scripted demo so the page still works before the Worker is deployed. */
(function () {
  "use strict";
  var D = window.LRAI || {};
  var O = D.owl || {};
  var $ = function (id) { return document.getElementById(id); };
  var wrap = $("owl-wrap"), log = $("owl-log"), form = $("owl-form"), input = $("owl-input"),
      status = $("owl-status"), talk = $("owl-talk"), talkLabel = $("owl-talk-label"),
      sound = $("owl-sound"), chips = $("owl-chips");
  if (!wrap || !form) return;

  var history = [];               /* {role, content} for the brain */
  var busy = false;
  var handsFree = false;          /* true while the visitor is talking, not typing */
  var greeted = false;            /* the owl says hello out loud the first time */
  var soundOn = true;
  try { soundOn = localStorage.getItem("owl-sound") !== "off"; } catch (e) {}
  sound.setAttribute("aria-pressed", String(soundOn));

  var Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
  var canListen = !!Rec;

  /* ---------- states: idle, listening, thinking, talking ---------- */
  var STATUS = {
    idle: canListen ? (O.idleLine || "Tap to talk, or type below.") : "Type your question below.",
    listening: "Listening… go ahead",
    thinking: "Thinking…",
    talking: "Talking…"
  };
  var LABEL = { idle: "Tap to talk", listening: "Listening… tap to stop", thinking: "Thinking…", talking: "Tap to interrupt" };
  var state = "idle";
  function setState(s, note) {
    state = s;
    wrap.classList.remove("listening", "thinking", "talking");
    if (s !== "idle") wrap.classList.add(s);
    status.textContent = note || STATUS[s];
    talkLabel.textContent = LABEL[s];
    talk.classList.toggle("on", s === "listening");
    talk.setAttribute("aria-pressed", String(s === "listening"));
  }

  /* ---------- the results box ---------- */
  function esc(s) { return s.replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function linkify(s) {
    return esc(s)
      .replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g, '<a href="$1" target="_blank" rel="noopener">$1</a>')
      .replace(/([\w.+-]+@[\w-]+\.[\w.]+[\w])/g, '<a href="mailto:$1">$1</a>');
  }
  function add(role, text) {
    var m = document.createElement("div");
    m.className = "msg " + (role === "user" ? "you" : "owl-msg");
    m.innerHTML = linkify(text);
    if (role !== "user") {
      var b = document.createElement("button");
      b.type = "button"; b.className = "hear"; b.textContent = "Hear it";
      b.setAttribute("aria-label", "Hear the owl say this");
      b.addEventListener("click", function () { handsFree = false; stopListening(); speak(text); });
      m.appendChild(b);
    }
    log.appendChild(m);
    log.scrollTop = log.scrollHeight;
    return m;
  }
  function typing() {
    var m = document.createElement("div");
    m.className = "msg owl-msg typing";
    m.setAttribute("aria-label", "The owl is thinking");
    m.innerHTML = "<span></span><span></span><span></span>";
    log.appendChild(m);
    log.scrollTop = log.scrollHeight;
    return m;
  }

  /* ---------- the owl's voice ---------- */
  var synth = window.speechSynthesis;
  var audio = null;
  var onSpoken = null;            /* what to do when the owl finishes a sentence */
  var current = null;             /* the utterance now playing; stale end events are ignored */
  function pickVoice() {
    if (!synth) return null;
    var vs = synth.getVoices().filter(function (v) { return /^en(-|_)/i.test(v.lang); });
    var prefer = O.browserVoices || ["Daniel", "Google UK English Male", "Alex", "Aaron", "Google US English", "Samantha"];
    for (var i = 0; i < prefer.length; i++) {
      for (var j = 0; j < vs.length; j++) if (vs[j].name.indexOf(prefer[i]) === 0) return vs[j];
    }
    return vs[0] || null;
  }
  function spoken(text) {                            /* read the words, not the web addresses */
    return text.replace(/https?:\/\/\S+/g, "the link in the box").replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "our email");
  }
  function done() {
    var next = onSpoken; onSpoken = null;
    setState("idle");
    if (next) next();
  }
  function stopTalking() {
    onSpoken = null; current = null;
    if (synth) synth.cancel();
    if (audio) { audio.pause(); audio = null; }
    if (state === "talking") setState("idle");
  }
  function speakBrowser(text) {
    if (!synth) return done();
    var u = new SpeechSynthesisUtterance(spoken(text));
    var v = pickVoice(); if (v) u.voice = v;
    u.rate = O.rate || 1.02; u.pitch = O.pitch || 0.95;
    current = u;
    u.onstart = function () { if (current === u) setState("talking"); };
    u.onend = u.onerror = function () { if (current === u) { current = null; done(); } };
    synth.speak(u);
  }
  /* then: optional function to run after the owl finishes (used to reopen the mic) */
  function speak(text, then) {
    stopTalking();
    onSpoken = then || null;
    if (!soundOn) return done();
    if (O.endpoint && O.voice === "cloned") {        /* Matt's voice, from the Worker */
      setState("talking");
      fetch(O.endpoint.replace(/\/$/, "") + "/speak", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: spoken(text) })
      }).then(function (r) { if (!r.ok) throw 0; return r.blob(); })
        .then(function (b) {
          if (state !== "talking") return;           /* interrupted while loading */
          audio = new Audio(URL.createObjectURL(b));
          audio.onended = audio.onerror = function () { audio = null; done(); };
          return audio.play();
        })
        .catch(function () { if (state === "talking") speakBrowser(text); });
      return;
    }
    speakBrowser(text);
  }
  if (synth && synth.onvoiceschanged !== undefined) synth.onvoiceschanged = function () {};

  /* ---------- the owl's brain ---------- */
  function ask(text) {
    if (!O.endpoint) return Promise.resolve(scripted(text));
    return fetch(O.endpoint.replace(/\/$/, "") + "/chat", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: history })
    }).then(function (r) {
      return r.json().then(function (j) {
        if (r.ok && j.reply) return j.reply;
        if (r.status === 429) return "I'm talking with a lot of people right now. Give me a moment and ask again, or email " + D.email + ".";
        throw 0;
      });
    }).catch(function () {
      return "I can't reach my brain right now. You can book a free chat with Matt at " + D.booking + " or email " + D.email + ".";
    });
  }

  /* viaVoice: the visitor spoke, so the owl speaks back and listens again */
  function send(text, viaVoice) {
    text = (text || "").trim();
    if (!text || busy) return;
    if (!viaVoice) handsFree = false;
    stopTalking(); stopListening();
    busy = true;
    chips.hidden = true;
    add("user", text);
    history.push({ role: "user", content: text });
    input.value = ""; grow();
    setState("thinking");
    var t = typing();
    ask(text).then(function (reply) {
      t.remove();
      add("owl", reply);
      history.push({ role: "assistant", content: reply });
      busy = false;
      if (viaVoice && handsFree) speak(reply, function () { if (handsFree) startListening(); });
      else setState("idle");
    });
  }

  /* ---------- listening (speech to text) ---------- */
  var rec = null, listening = false;
  if (!canListen) { talk.hidden = true; form.classList.add("solo"); }
  function stopListening() { if (rec && listening) { listening = false; rec.abort(); } }
  function startListening() {
    if (!canListen || busy) return;
    stopTalking();
    rec = new Rec();
    rec.lang = "en-US"; rec.interimResults = true; rec.continuous = false;
    var finalText = "", heard = false, blocked = false;
    rec.onstart = function () { listening = true; setState("listening"); };
    rec.onresult = function (e) {
      var interim = "";
      heard = true;
      for (var i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalText += e.results[i][0].transcript; else interim += e.results[i][0].transcript;
      }
      input.value = (finalText + interim).trim(); grow();
    };
    rec.onerror = function (e) { if (e.error === "not-allowed" || e.error === "service-not-allowed") blocked = true; };
    rec.onend = function () {
      var wasListening = listening;
      listening = false;
      if (finalText.trim()) return send(finalText, true);
      handsFree = false;                            /* silence ends the voice conversation */
      if (busy) return;
      if (blocked) setState("idle", "Your browser blocked the microphone. You can type below instead.");
      else if (wasListening && !heard) setState("idle", "I didn't catch anything. Tap to talk when you're ready.");
      else setState("idle");
    };
    rec.start();
  }
  talk.addEventListener("click", function () {
    if (state === "listening") { handsFree = false; stopListening(); setState("idle"); return; }
    if (state === "thinking") return;
    handsFree = true;
    if (!greeted && !history.length) {              /* first tap: say hello, then listen */
      greeted = true;
      return speak(O.spokenGreeting || "Hi, I'm the Lakes Region AI owl. What can I help you with?", function () { if (handsFree) startListening(); });
    }
    startListening();                               /* also interrupts the owl mid-sentence */
  });

  /* ---------- wiring ---------- */
  function grow() { input.style.height = "auto"; input.style.height = Math.min(input.scrollHeight, 140) + "px"; }
  input.addEventListener("input", grow);
  input.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(input.value, false); }
  });
  input.addEventListener("focus", function () { if (listening) { handsFree = false; stopListening(); setState("idle"); } });
  form.addEventListener("submit", function (e) { e.preventDefault(); send(input.value, false); });
  sound.addEventListener("click", function () {
    soundOn = !soundOn;
    sound.setAttribute("aria-pressed", String(soundOn));
    try { localStorage.setItem("owl-sound", soundOn ? "on" : "off"); } catch (e) {}
    if (!soundOn && state === "talking") {         /* mute mid-sentence: keep the conversation going */
      var next = onSpoken; stopTalking(); if (next) next();
    }
  });
  var owlBtn = $("owl-face");
  function poke() {
    if (state === "talking") { handsFree = false; return stopTalking(); }
    var last = history.filter(function (h) { return h.role === "assistant"; }).pop();
    greeted = true;
    speak(last ? last.content : (O.spokenGreeting || greeting));
  }
  owlBtn.addEventListener("click", poke);
  owlBtn.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); poke(); } });

  (O.suggestions || []).forEach(function (q) {
    var b = document.createElement("button");
    b.type = "button"; b.textContent = q;
    b.addEventListener("click", function () { send(q, false); });
    chips.appendChild(b);
  });

  var call = $("owl-call");                         /* "Call or text the owl" once the number exists */
  if (call && D.phone) {
    call.hidden = false;
    call.href = "tel:" + D.phone.replace(/[^\d+]/g, "");
    call.querySelector("b").textContent = D.phone;
  }

  var greeting = O.greeting || "Hi, I'm the Lakes Region AI owl.";
  add("owl", greeting);
  setState("idle");

  /* ---------- scripted demo (only until the Worker is live) ---------- */
  function scripted(text) {
    var t = text.toLowerCase();
    var A = [
      [/(price|cost|how much|expensive|cheap|afford|fee|monthly)/, "It's a monthly plan with the software included, priced to fit your business. Matt can give you a real number on a free 20-minute chat: " + D.booking],
      [/(voice|sound like|my voice|clone|robot)/, "It always says up front that it's an AI. How it sounds on the phone is something to talk through with Matt on a free 20-minute chat: " + D.booking],
      [/(train|learn|website|menu|flyer|brochure|update|promotion|upc|stock|register|point of sale|pos)/, "It learns from what you've already made, like your website, menus and flyers. When you change a price or run a promotion, it keeps up, and you don't do anything different."],
      [/(report|crm|gohighlevel|ghl|lead|dashboard)/, "Every call, text and chat lands in GoHighLevel. You get the short version in real time: what people asked, what they wanted, and who needs a call back."],
      [/(phone|call|text|sms)/, "Same agent, three doors: your phone, your texts, and front and center on your website, like me. If it doesn't know something, it takes the details and passes them to you."],
      [/(who|matt|about|where|laconia|local|based)/, "We're in Laconia, and Matt Alighieri runs it. He spent sixteen years building digital systems at places like Apple and iHeartMedia, and he works in person around the Lakes Region."],
      [/(how long|setup|set up|start|get started|onboard)/, "It depends on your business. It starts with a free 20-minute chat with Matt: " + D.booking],
      [/(launch|partner|apply|free setup)/, "We're choosing a few local businesses to pilot the agent with. You can apply at https://lakesregionai.com/apply.html"],
      [/(staff|replace|job|employee)/, "It takes the chores, not the people. It handles the repeat questions and after-hours calls so your team can focus on customers."],
      [/(restaurant|shop|store|marina|inn|salon|contractor|plumb|hvac|auto|retail|my business|i run|i own)/, "That's just the kind of business I'm built for. Once my full brain is switched on, I can play your business's agent right here. For now, Matt can show you on a free chat: " + D.booking],
      [/^(thanks|thank you|thx|great|ok|okay|cool|got it)\b/, "Anytime. Anything else you'd like to know?"],
      [/^(hi|hello|hey|good (morning|afternoon|evening))\b/, "Hi! What would you like to know? You can ask what I do, or tell me about your business."]
    ];
    for (var i = 0; i < A.length; i++) if (A[i][0].test(t)) return A[i][1];
    return "Good question. I'm on a short demo script right now, so I may not know that one yet. Matt can answer it on a free chat: " + D.booking;
  }
})();
