/**
 * Cliente SMTP mínimo propio (RFC 5321) sobre TLS implícito (puerto 465),
 * con AUTH PLAIN. Sin dependencias. Suficiente para correos transaccionales
 * de texto (verificación, recuperación de contraseña, avisos).
 *
 * SMTP_URL: smtps://usuario:contraseña@smtp.servidor.com:465
 */
import { randomUUID } from "node:crypto";
import { connect, type TLSSocket } from "node:tls";
import type { Mail } from "./mail.js";

const DEFAULT_PORT = 465;
const TIMEOUT_MS = 15_000;
const REPLY_CODE_LENGTH = 3;
const CODE_READY = "220";
const CODE_OK = "250";
const CODE_AUTH_OK = "235";
const CODE_DATA = "354";
const CODE_BYE = "221";

// Última línea de una respuesta SMTP: acepta "250 OK" (código + espacio); rechaza "250-PIPELINING" (continúa).
// https://regex101.com/?flavor=javascript&regex=%5E%5Cd%7B3%7D%20&testString=250%20OK%0A250-PIPELINING
const FINAL_LINE = /^\d{3} /;
// Puntos al inicio de línea en el cuerpo: ".firma" → "..firma" (dot-stuffing RFC 5321 §4.5.2).
// https://regex101.com/?flavor=javascript&regex=%5E%5C.&flags=gm&testString=.firma%0Ahola
const LEADING_DOT = /^\./gm;
// Saltos de línea sueltos: "a\nb" → "a\r\nb"; deja "a\r\nb" igual.
// https://regex101.com/?flavor=javascript&regex=%5Cr%3F%5Cn&flags=g&testString=a%0Ab
const NEWLINE = /\r?\n/g;
// Dirección dentro de "Nombre <correo@dominio>": captura "correo@dominio"; sin ángulos no casa.
// https://regex101.com/?flavor=javascript&regex=%3C(%5B%5E%3E%5D%2B)%3E&testString=Convivo%20%3Cno-reply%40convivo.app%3E
const ANGLE_ADDRESS = /<([^>]+)>/;

function encodeHeader(value: string): string {
  return `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}

function readReply(socket: TLSSocket): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: string[] = [];
    const onData = (data: Buffer) => {
      chunks.push(data.toString("utf8"));
      const lines = chunks.join("").split("\r\n").filter(Boolean);
      const last = lines.at(-1) ?? "";
      if (FINAL_LINE.test(last)) {
        socket.off("data", onData);
        resolve(last);
      }
    };
    socket.on("data", onData);
    socket.once("error", reject);
  });
}

async function command(socket: TLSSocket, line: string | null, expect: string): Promise<void> {
  if (line !== null) socket.write(`${line}\r\n`);
  const reply = await readReply(socket);
  if (reply.slice(0, REPLY_CODE_LENGTH) !== expect) {
    throw new Error(`SMTP: respuesta inesperada a "${line?.split(" ")[0] ?? "conexión"}": ${reply}`);
  }
}

export async function sendSmtp(smtpUrl: string, from: string, mail: Mail): Promise<void> {
  const url = new URL(smtpUrl);
  const user = decodeURIComponent(url.username);
  const pass = decodeURIComponent(url.password);
  const fromAddress = ANGLE_ADDRESS.exec(from)?.[1] ?? from;

  const socket = connect({ host: url.hostname, port: Number(url.port) || DEFAULT_PORT, servername: url.hostname });
  socket.setTimeout(TIMEOUT_MS, () => socket.destroy(new Error("SMTP: tiempo de espera agotado")));

  const body = [
    `From: ${from}`,
    `To: <${mail.to}>`,
    `Subject: ${encodeHeader(mail.subject)}`,
    `Message-ID: <${randomUUID()}@${url.hostname}>`,
    `Date: ${new Date().toUTCString()}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    mail.text.replace(LEADING_DOT, "..").replace(NEWLINE, "\r\n"),
    ".",
  ].join("\r\n");

  try {
    await command(socket, null, CODE_READY);
    await command(socket, `EHLO ${url.hostname}`, CODE_OK);
    await command(socket, `AUTH PLAIN ${Buffer.from(`\0${user}\0${pass}`).toString("base64")}`, CODE_AUTH_OK);
    await command(socket, `MAIL FROM:<${fromAddress}>`, CODE_OK);
    await command(socket, `RCPT TO:<${mail.to}>`, CODE_OK);
    await command(socket, "DATA", CODE_DATA);
    await command(socket, body, CODE_OK);
    await command(socket, "QUIT", CODE_BYE);
  } finally {
    socket.end();
  }
}
