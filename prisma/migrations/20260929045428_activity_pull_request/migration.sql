-- AlterTable
ALTER TABLE "activities" ADD COLUMN     "pull_request_id" TEXT;

-- CreateIndex
CREATE INDEX "activities_pull_request_id_idx" ON "activities"("pull_request_id");

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_pull_request_id_fkey" FOREIGN KEY ("pull_request_id") REFERENCES "pull_request_links"("id") ON DELETE SET NULL ON UPDATE CASCADE;
