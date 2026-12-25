const SMS_TEMPLATES = {
  verification: (code) => `HS-POS verification code: ${code}. This confirms you own this number. Reply STOP to opt out.`,
  confirmation: "HS-POS reminders are set up. Reply STOP anytime to opt out.",
};

function reminderUrl() {
  if (process.env.VERCEL_ENV === "production") return "https://hspos-phase2.vercel.app";
  return "https://hspos-phase2-git-integration-wo-004-blessdachild-2816s-projects.vercel.app";
}

module.exports = { SMS_TEMPLATES, reminderUrl };
