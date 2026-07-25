const { GoogleGenAI } = require('@google/genai');
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
async function main() {
  try {
    const models = await ai.models.list();
    for (const m of models) {
      console.log(m.name);
    }
  } catch (e) {
    console.error(e);
  }
}
main();
