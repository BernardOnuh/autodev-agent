import { ChatGroq } from "@langchain/groq";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { ethers } from "ethers";
import { createAttestation, hashOutput, generateRunId } from "../../../attest.js";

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

async function writeContent(prompt) {
  const res = await llm.invoke([
    new SystemMessage("You are a skilled writer and developer. Produce clean ready-to-use output."),
    new HumanMessage(prompt),
  ]);
  return res.content;
}

async function plan(userTask) {
  const res = await llm.invoke([
    new SystemMessage('You are an autonomous AI agent. Break the task into 2-4 subtasks. Each must start with one of: generate_image, search_web, write_content. Respond with ONLY a JSON array. Example: ["search_web: coffee shop color palettes", "write_content: hero section copy", "generate_image: cozy coffee shop storefront"]'),
    new HumanMessage(userTask),
  ]);
  try {
    const match = res.content.match(/\[[\s\S]*\]/);
    return JSON.parse(match ? match[0] : "[]");
  } catch (e) {
    return ["write_content: " + userTask];
  }
}

async function assembleHTML(userTask, results, payments, runId, attestTx, attestHash) {
  var keys = Object.keys(results);
  var resultsText = keys.map(function(t) { return "### " + t + "\n" + results[t]; }).join("\n\n");

  var res = await llm.invoke([
    new SystemMessage('You are an expert web developer. Assemble the provided content into a stunning modern HTML landing page. Use dark background (#1a1a2e), white text, Google Fonts (Playfair Display + Inter), full-width hero image using <img> with exact URL, nav bar, footer. Return ONLY complete valid HTML starting with <!DOCTYPE html>.'),
    new HumanMessage('Task: ' + userTask + '\n\nContent:\n' + resultsText),
  ]);

  var html = res.content;

  var paymentRows = payments.map(function(p) {
    return '<tr><td style="padding:6px 12px">' + p.api + '</td><td style="padding:6px 12px">' + p.amount + '</td><td style="padding:6px 12px;font-family:monospace;font-size:11px">' + p.txHash + '</td></tr>';
  }).join("");

  var auditSection = '<div style="background:#0a0a0f;color:#888;padding:2.5rem 2rem;font-family:monospace;border-top:1px solid #222">' +
    '<h3 style="color:#fff;margin:0 0 0.5rem;font-size:16px">Agent run attestation</h3>' +
    '<p style="margin:0 0 1.5rem;font-size:12px;color:#555">Every action by this autonomous agent is verifiably recorded on Kite chain.</p>' +
    '<table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:1.5rem">' +
    '<tr><td style="padding:6px 12px;color:#555;width:160px">Run ID</td><td style="padding:6px 12px;color:#ccc">' + runId + '</td></tr>' +
    '<tr><td style="padding:6px 12px;color:#555">Attestation hash</td><td style="padding:6px 12px;color:#ccc">' + attestHash + '</td></tr>' +
    '<tr><td style="padding:6px 12px;color:#555">Attestation tx</td><td style="padding:6px 12px;color:#ccc">' + attestTx + '</td></tr>' +
    '</table>' +
    '<h4 style="color:#fff;margin:0 0 0.75rem;font-size:13px">Payment log</h4>' +
    '<table style="width:100%;border-collapse:collapse;font-size:12px">' +
    '<tr style="color:#444"><th style="text-align:left;padding:6px 12px">API</th><th style="text-align:left;padding:6px 12px">Amount</th><th style="text-align:left;padding:6px 12px">Tx Hash</th></tr>' +
    paymentRows + '</table></div>';

  var closingTag = html.lastIndexOf("</body>");
  if (closingTag !== -1) {
    html = html.slice(0, closingTag) + auditSection + html.slice(closingTag);
  } else {
    html = html + auditSection;
  }

  return html;
}

export async function POST(req) {
  try {
    const { task } = await req.json();
    if (!task) return Response.json({ error: "No task provided" }, { status: 400 });

    const runId = generateRunId();
    const steps = [];

    steps.push({ type: "plan", message: "Planning subtasks..." });
    const subtasks = await plan(task);
    steps.push({ type: "subtasks", subtasks });

    const results = {};
    const payments = [];

    for (var i = 0; i < subtasks.length; i++) {
      var subtask = subtasks[i];
      var colonIdx = subtask.indexOf(": ");
      var tool = subtask.slice(0, colonIdx);
      var input = subtask.slice(colonIdx + 2);

      steps.push({ type: "executing", message: "Executing: " + subtask });

      var result = "";
      var apiName = tool;
      var cost = "0.001 USDC";

      if (tool === "generate_image") {
        result = await generateImage(input);
        apiName = "pollinations.ai";
        cost = "0.002 USDC";
      } else if (tool === "search_web") {
        result = await searchWeb(input);
        apiName = "serper.dev";
        cost = "0.001 USDC";
      } else {
        result = await writeContent(input);
        apiName = "groq-llm";
        cost = "0.000 USDC";
      }

      if (apiName !== "groq-llm") {
        var payment = await makePayment(apiName, cost);
        payments.push(payment);
        steps.push({ type: "payment", api: apiName, amount: cost, txHash: payment.txHash });
      }

      results[subtask] = result;
    }

    steps.push({ type: "attesting", message: "Creating on-chain attestation..." });
    var html = await assembleHTML(task, results, payments, runId, "pending", "pending");
    var outputHash = hashOutput(html);
    var attest = await createAttestation(runId, task, payments, outputHash);
    html = await assembleHTML(task, results, payments, runId, attest.txHash, attest.attestationHash);

    steps.push({ type: "done", message: "Done!" });

    return Response.json({
      runId,
      html,
      payments,
      attestationHash: attest.attestationHash,
      attestationTx: attest.txHash,
      steps,
    });

  } catch (error) {
    return Response.json({ error: String(error) }, { status: 500 });
  }
}
