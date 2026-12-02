/* Lakes Region AI: the catalog. Every swappable thing on the page lives here.

   HOW TO SWAP (plain steps)
   1. A photo: put the full-size file in the images folder, then type its name after
      file: under "photos" below. Leave file: "" and the page shows a labelled empty slot.
   2. Offer words or prices: replace the words inside the quotes. Nothing else changes.
   3. The launch-partner banner: edit the words under "promo". Change on: true to on: false
      to turn it off early. It also hides itself after the end date.
   Save the file and refresh the page. */

window.LRAI = {
  booking: "https://calendly.com/matt-matthewalighieri/lakes-region-ai-chat",
  bookingLabel: "Book a Free 20-Minute Chat",
  email: "info@lakesregionai.com",
  phone: "", /* future LRAI line; leave empty until it exists */

  photos: {
    /* The big lake photo behind the hero and the seasonal band. Empty until your own shot is ready
       (shot list #1). The placeholder is kept, unpublished, in LRAi/Originals/fall-reflection.jpg. */
    "backdrop": { file: "", alt: "A hillside of peak fall maples in red, orange and gold above a dark evergreen shoreline, mirrored in still lake water", caption: "" },
    "owl":      { file: "images/owl-mark.jpg", alt: "", caption: "" },
    /* Matt's portrait: 4:5, at a laptop or a local counter. Not shot yet. */
    "matt":     { file: "", alt: "Matt Alighieri", caption: "" },

    /* Town photos for a later section, not shown on the page yet. Add your own shots here.
       The unlicensed placeholders are kept, unpublished, in LRAi/Originals/towns. */
    "laconia":   { file: "", alt: "Old brick mill and smokestack reflected in the river in downtown Laconia", caption: "Laconia" },
    "meredith":  { file: "", alt: "Meredith village from above in fall color, white church steeples and the waterfront on Lake Winnipesaukee", caption: "Meredith" },
    "alton":     { file: "", alt: "The bandstand on Alton Bay with a wooden runabout passing and fall color on the hills", caption: "Alton" },
    "wolfeboro": { file: "", alt: "The red Victorian train station in Wolfeboro under a blue sky", caption: "Wolfeboro" }
  },

  /* The talking owl on the home page.
     endpoint: the Cloudflare Worker address once it's deployed (see 02 WEBSITE/owl-worker/README.md).
       Leave it "" and the owl runs a short scripted demo instead of its full brain.
     voice: "browser" uses the visitor's built-in voice; "cloned" uses the voice set up in the Worker (ElevenLabs). */
  owl: {
    endpoint: "https://lrai-owl.lrai-owl-worker.workers.dev",
    voice: "cloned",
    greeting: "Hi, I'm the AI version of Matt Alighieri, owner of Lakes Region AI, speaking in Matt's own voice. I'd love to show you what an agent like me can do for a business like yours. Tell me what kind of business you run, or ask me anything.",
    spokenGreeting: "Hi, I'm the AI version of Matt Alighieri, owner of Lakes Region AI. I'd love to show you what an agent like me could do for a business like yours. What kind of business do you run?",
    idleLine: "Tap to talk, or type below.",
    suggestions: [
      "What do you do?",
      "Does it work on the phone and by text?",
      "How does it learn my business?",
      "Show me how you'd answer for my shop"
    ]
  },

  /* The launch banner in the hero (the whole banner links to the application form),
     and the flag on the first plan. */
  promo: {
    on: false, /* banner is not on any page right now; no dates, deadlines or prices in its words */
    tag: "Pilot businesses",
    line: "We're choosing a few local businesses to pilot the agent with, and we stay with you the whole way.",
    note: "Apply to pilot with us",
    flag: "Pilot business",
    link: "apply.html",
    ends: "2026-12-31T23:59:59-05:00",
    photo: "owl"
  },

  /* Forms: the launch application (apply.html) and the contact form (contact.html).
     formAction: paste the form service's address here (Formspree, Basin, etc.) to receive
     answers directly. Leave it "" and the form opens a ready-to-send email to emailTo instead. */
  forms: {
    apply:   { formAction: "", emailTo: "info@lakesregionai.com", subject: "Pilot application: {business}" },
    contact: { formAction: "", emailTo: "info@lakesregionai.com", subject: "Website message from {name}" }
  }
};
