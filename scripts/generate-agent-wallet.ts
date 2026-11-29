import { Keypair } from "@solana/web3.js";
import bs58 from "bs58";

const agent = Keypair.generate();
const oracle = Keypair.generate();

console.log(`Agent public key: ${agent.publicKey.toBase58()}`);
console.log(`AGENT_PRIVATE_KEY=${bs58.encode(agent.secretKey)}`);
console.log(`ORACLE_RECIPIENT_PUBKEY=${oracle.publicKey.toBase58()}`);
console.log("");
console.log("Write both lines to .env.local. Do not commit them.");
console.log("Airdrop Devnet SOL to the agent and to ORACLE_RECIPIENT_PUBKEY.");
console.log("The oracle account must already exist: 500000 lamports is below rent-exempt minimum.");
