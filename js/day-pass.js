/* =========================================================
   FREE DAY PASS FORM — where sign-ups are emailed.

   Each sign-up is emailed to this address by FormSubmit
   (formsubmit.co, free, no account). The very first sign-up
   triggers one "Activate Form" email to this address: click
   the button in it once, and every sign-up after that arrives.
   To change the address, change it here (it needs activating
   again the same way).
   ========================================================= */
var DAY_PASS_EMAIL = "b17ady@gmail.com";

(function () {
  var form = document.querySelector(".day-pass-form");
  if (!form) return;

  var done = document.querySelector(".day-pass-done");
  var status = form.querySelector(".form-status");
  var button = form.querySelector(".day-pass-submit");

  // Where the visitor came from: the newspaper QR code adds ?src=mail
  var params = new URLSearchParams(window.location.search);
  var source = params.get("src") === "mail" ? "The Mail newspaper (QR code)"
             : params.get("src") ? params.get("src")
             : "Website";

  var checks = {
    name: function (v) {
      return v.length >= 2 ? "" : "Please enter your name.";
    },
    email: function (v) {
      return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? "" : "Please enter a valid email address.";
    },
    phone: function (v) {
      var digits = v.replace(/\D/g, "");
      return digits.length >= 10 && digits.length <= 15 ? "" : "Please enter a valid phone number.";
    }
  };

  function validate(field) {
    var input = form.elements[field];
    var message = checks[field](input.value.trim());
    var error = document.getElementById("dp-" + field + "-error");
    error.textContent = message;
    input.setAttribute("aria-invalid", message ? "true" : "false");
    if (message) input.setAttribute("aria-describedby", error.id);
    else input.removeAttribute("aria-describedby");
    return !message;
  }

  // Check each field when the visitor leaves it, and again as they fix it
  Object.keys(checks).forEach(function (field) {
    var input = form.elements[field];
    input.addEventListener("blur", function () { if (input.value) validate(field); });
    input.addEventListener("input", function () {
      if (input.getAttribute("aria-invalid") === "true") validate(field);
    });
  });

  // The offer is only for people who haven't trained here in the past 12 months
  var eligible = form.elements.eligible;
  var eligibleError = document.getElementById("dp-eligible-error");
  function checkEligible() {
    var message = eligible.checked ? "" : "This offer is only for people who haven't trained with us in the past 12 months.";
    eligibleError.textContent = message;
    eligible.setAttribute("aria-invalid", message ? "true" : "false");
    return !message;
  }
  eligible.addEventListener("change", function () {
    if (eligible.getAttribute("aria-invalid") === "true") checkEligible();
  });

  // Short code staff can match against the sign-up email, e.g. TP-7K4QX2
  function passCode() {
    var chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";   // no 0/O or 1/I/L mix-ups
    var out = "";
    var rand = window.crypto && window.crypto.getRandomValues
      ? window.crypto.getRandomValues(new Uint32Array(6))
      : Array.from({ length: 6 }, function () { return Math.floor(Math.random() * 4294967296); });
    for (var i = 0; i < 6; i++) out += chars.charAt(rand[i] % chars.length);
    return "TP-" + out;
  }

  function showError(message) {
    status.textContent = message;
    status.classList.add("is-error");
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    status.textContent = "";
    status.classList.remove("is-error");

    var ok = true;
    var firstBad = null;
    Object.keys(checks).forEach(function (field) {
      if (!validate(field)) {
        ok = false;
        if (!firstBad) firstBad = form.elements[field];
      }
    });
    if (!checkEligible()) {
      ok = false;
      if (!firstBad) firstBad = eligible;
    }
    if (!ok) { firstBad.focus(); return; }

    var name = form.elements.name.value.trim();
    var code = passCode();

    // Bots tick the hidden box; quietly pretend it worked
    if (form.elements.botcheck.checked) { finish(name, code); return; }

    if (!DAY_PASS_EMAIL) {
      showError("Sorry, sign-ups aren't switched on yet. Please call us on 01229 877892 to claim your day pass.");
      return;
    }

    var payload = {
      _subject: "Free day pass claim: " + name + " (" + code + ")",
      _template: "table",
      _captcha: "false",
      name: name,
      email: form.elements.email.value.trim(),
      phone: form.elements.phone.value.trim(),
      "Pass code": code,
      "Not trained here in the past 12 months": "Confirmed",
      "Happy to receive offers": form.elements.marketing.checked ? "Yes" : "No",
      "Came from": source,
      _honey: ""
    };

    button.disabled = true;
    button.textContent = "Sending…";

    var controller = "AbortController" in window ? new AbortController() : null;
    var timer = controller && setTimeout(function () { controller.abort(); }, 15000);

    fetch("https://formsubmit.co/ajax/" + encodeURIComponent(DAY_PASS_EMAIL), {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(payload),
      signal: controller ? controller.signal : undefined
    })
      .then(function (res) { return res.json().then(function (data) { return { ok: res.ok, data: data }; }); })
      .then(function (r) {
        var success = r.data && String(r.data.success) === "true";
        // The very first sign-up only triggers the "Activate Form" email
        var activating = r.data && /activat/i.test(r.data.message || "");
        if (r.ok && (success || activating)) finish(name, code);
        else throw new Error((r.data && r.data.message) || "Send failed");
      })
      .catch(function () {
        showError("Sorry, something went wrong sending your details. Please try again, or call us on 01229 877892.");
        button.disabled = false;
        button.textContent = "Claim my free day pass";
      })
      .then(function () { if (timer) clearTimeout(timer); });
  });

  // Swap the form for the pass, sized to screenshot on a phone
  function finish(name, code) {
    var today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    done.querySelector(".pass-name").textContent = name;
    done.querySelector(".pass-code").textContent = code;
    done.querySelector(".pass-date").textContent = today;
    form.hidden = true;
    done.hidden = false;
    document.body.classList.add("pass-claimed");
    window.scrollTo(0, 0);
    done.setAttribute("tabindex", "-1");
    done.focus({ preventScroll: true });
  }
})();
