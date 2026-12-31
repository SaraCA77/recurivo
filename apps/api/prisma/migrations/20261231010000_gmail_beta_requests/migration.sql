CREATE TABLE "GmailBetaRequest" (
    "userId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "lastSentAt" TIMESTAMP(3),
    "sendingAt" TIMESTAMP(3),
    "approvedAt" TIMESTAMP(3),
    CONSTRAINT "GmailBetaRequest_pkey" PRIMARY KEY ("userId"),
    CONSTRAINT "GmailBetaRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
