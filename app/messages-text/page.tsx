"use client";

import { useState, FormEvent } from "react";
import {
  Authenticated,
  Unauthenticated,
  useQuery,
  useMutation,
} from "convex/react";
import { api } from "@/convex/_generated/api";
import { SignInButton, UserButton } from "@clerk/nextjs";

function MessagesContent() {
  const [text, setText] = useState("");

  // These only run when inside <Authenticated>
  const messages = useQuery(api.messages.list, {});
  const sendMessage = useMutation(api.messages.send);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;

    try {
      await sendMessage({ body: text });
      setText("");
    } catch (err) {
      console.error(err);
      alert((err as Error).message);
    }
  };

  return (
    <main style={{ padding: 24, maxWidth: 600, margin: "0 auto" }}>
      <h1>Convex + Clerk messages test</h1>

      <div style={{ marginBottom: 16 }}>
        <UserButton />
      </div>

      <form onSubmit={handleSubmit} style={{ marginTop: 16, marginBottom: 24 }}>
        <input
          style={{ padding: 8, width: "100%", marginBottom: 8 }}
          placeholder="Type a message..."
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" style={{ padding: "8px 16px" }}>
          Send
        </button>
      </form>

      <section>
        <h2>Messages</h2>
        {messages === undefined && <p>Loading...</p>}
        {messages && messages.length === 0 && <p>No messages yet.</p>}
        {messages && messages.length > 0 && (
          <ul>
            {messages.map((m) => (
              <li key={m._id}>
                <strong>{new Date(m.createdAt).toLocaleString()}:</strong>{" "}
                {m.body}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

export default function MessagesTextPage() {
  return (
    <>
      {/* Only children of <Authenticated> are allowed to run Convex queries that require auth */}
      <Authenticated>
        <MessagesContent />
      </Authenticated>

      <Unauthenticated>
        <main style={{ padding: 24, maxWidth: 600, margin: "0 auto" }}>
          <h1>Convex + Clerk messages test</h1>
          <p>You must be signed in to see and send messages.</p>
          <SignInButton />
        </main>
      </Unauthenticated>
    </>
  );
}
