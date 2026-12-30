CREATE TABLE "UsageReview" (
 "subscriptionId" TEXT NOT NULL, "month" TEXT NOT NULL, "usage" TEXT NOT NULL,
 "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "UsageReview_pkey" PRIMARY KEY ("subscriptionId","month"),
 CONSTRAINT "UsageReview_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "Subscription"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE "SavingsEntry" (
 "id" TEXT NOT NULL, "userId" TEXT NOT NULL, "name" TEXT NOT NULL, "month" TEXT NOT NULL,
 "amount" DECIMAL(14,2) NOT NULL, "currency" TEXT NOT NULL, "reason" TEXT NOT NULL,
 "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "SavingsEntry_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "SavingsEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "SavingsEntry_userId_month_idx" ON "SavingsEntry"("userId","month");
CREATE TABLE "SharedPeriod" (
 "subscriptionId" TEXT NOT NULL, "period" TEXT NOT NULL, "currency" TEXT NOT NULL, "mode" TEXT NOT NULL,
 "rows" JSONB NOT NULL, "updatedAt" TIMESTAMP(3) NOT NULL,
 CONSTRAINT "SharedPeriod_pkey" PRIMARY KEY ("subscriptionId","period"),
 CONSTRAINT "SharedPeriod_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "Subscription"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
