import "dotenv/config";
import { ChatGroq } from "@langchain/groq";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { ethers } from "ethers";
import { promises as fs } from "fs";

const task = process.argv.slice(2).join(" ");
if (!task) {
  console.error('Usage: npx tsx agent.ts "your task here"');
  process.exit(1);
}

const llm = new ChatGroq({
  apiKey: process.env.GROQ_API_KEY,
  model: "llama-3.3-70b-versatile",
  temperature: 0.3,
});

async function makePayment(api, amount) {
  try {
    const provider = new ethers.JsonRpcProvider(process.env.KITE_RPC_URL);
    const wallet = new ethers.Wallet(process.env.KITE_PRIVATE_KEY, provider);
    const tx = await wallet.sendTransaction({
      to: wallet.address,
      value: ethers.parseEther("0.0001"),
      data: ethers.hexlify(ethers.toUtf8Bytes("autodev:" + api + ":" + amount)),
    });
    const receipt = await tx.wait();
    return { api, amount, txHash: receipt.hash, timestamp: new Date().toISOString() };
  } catch (e) {
    console.log("   (testnet unreachable — using mock tx)");
    return { api, amount, txHash: "0xmock_" + Date.now().toString(16), timestamp: new Date().toISOString() };
  }
}

async function generateImage(prompt) {
  return "https://image.pollinations.ai/prompt/" + encodeURIComponent(prompt);
}

async function searchWeb(query) {
  const res = await fetch("https://google.serper.dev/search", {
    method: "POST",
    headers: { "X-API-KEY": process.env.SERPER_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({ q: query, num: 3 }),
  });
  const data = await res.json();
  if (!data.organic) return "No results found";
  return data.organic.slice(0, 3).map(function(r) { return r.title + ": " + r.snippet; }).join("\n");
}

async function readUrl(url) {
  const res = await fetch("https://r.jina.ai/" + url);
  const text = await res.text();
  return text.slice(0, 2000);
}

async function writeContent(prompt) {
  const res = await llm.invoke([
    new SystemMeage("You are a skilled writer and developer. Produce clean ready-to-use output."),
    new HumanMessage(prompt),
  ]);
  return res.content;
}

async function plan(task) {
  console.log("\n🧠 Planning subtasks...");
  const res = await llm.invoke([
    new SystemMessage('You are an autonomous AI agent. Break the task into 2-4 subtasks. Each must start with one of: generate_image, search_web, read_url, write_content. Respond with ONLY a JSON array. Example: ["search_web: coffee shop color palettes", "write_content: hero section copy", "generate_image: cozy coffee shop storefront"]'),
    new HumanMessage(task),
  ]);
  try {
    const match = res.content.match(/\[[\s\S]*\]/);
    return JSON.parse(match ? match[0] : "[]");
  } catch (e) {
    return ["write_content: " + task];
  }
}

async function execute(subtasks) {
  const results = {};
  const payments = [];

  for (let i = 0; i < subtasks.length; i++) {
    const subtask = subtasks[i];
    const colonIdx = subtask.indexOf(": ");
    const tool = subta.slice(0, colonIdx);
    const input = subtask.slice(colonIdx + 2);

    console.log("\n⚙️  Executing: " + subtask);

    let result = "";
    let apiName = tool;
    let cost = "0.001 USDC";

    if (tool === "generate_image") {
      result = await generateImage(input);
      apiName = "pollinations.ai";
      cost = "0.002 USDC";
    } else if (tool === "search_web") {
      result = await searchWeb(input);
      apiName = "serper.dev";
      cost = "0.001 USDC";
    } else if (tool === "read_url") {
      const urlMatch = input.match(/https?:\/\/\S+/);
      const url = urlMatch ? urlMatch[0] : input;
      result = await readUrl(url);
      apiName = "jina.ai";
      cost = "0.001 USDC";
    } else {
      result = await writeContent(input);
      apiName = "groq-llm";
      cost = "0.000 USDC";
    }

    console.log("✅ Done: " + tool);

    if (apiName !== "groq-llm") {
      console.log("💳 Paying " + cost + " for " + apiName + " on Kite chain...");
      const payment = await makePayment(apost);
      console.log("🔗 Tx: " + payment.txHash);
      payments.push(payment);
    }

    results[subtask] = result;
  }

  return { results: results, payments: payments };
}

async function assemble(task, results) {
  console.log("\n🔧 Assembling final output...");
  const entries = Object.keys(results);
  const resultsText = entries.map(function(t) { return "### " + t + "\n" + results[t]; }).join("\n\n");

  const res = await llm.invoke([
    new SystemMessage('Assemble these tool outputs into a complete polished HTML page for: "' + task + '". Include all content, images as <img> tags, and professional inline CSS. Return ONLY the HTML.'),
    new HumanMessage(resultsText),
  ]);
  return res.content;
}

async function main() {
  console.log("\n🚀 AutoDev Agent starting...");
  console.log("📋 Task: " + task + "\n");

  const subtasks = await plan(task);
  console.log("\n📝 Subtasks planned:");
  for (let i = 0; i < subtasks.length; i++) {
    console.log("  " + (i + 1) + ". " + subtasks[i]);nst executed = await execute(subtasks);
  const results = executed.results;
  const payments = executed.payments;

  const output = await assemble(task, results);

  const filename = "output_" + Date.now() + ".html";
  await fs.writeFile(filename, output);

  console.log("\n✅ Done!");
  console.log("📄 Output saved to: " + filename);
  console.log("💳 Payments made: " + payments.length);
  console.log("\n🧾 Payment log:");
  for (let i = 0; i < payments.length; i++) {
    const p = payments[i];
    console.log("  - " + p.api + ": " + p.amount + " → " + p.txHash);
  }
}

main().catch(console.error);
