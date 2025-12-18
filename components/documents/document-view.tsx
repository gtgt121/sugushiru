"use client"

import { useState } from "react"
import { Grid3x3, List, Upload, FolderPlus, Sparkles } from "lucide-react"
import type { Document } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { DocumentGrid } from "./document-grid"
import { DocumentList } from "./document-list"
import { UploadZone } from "./upload-zone"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

interface DocumentViewProps {
  documents: Document[]
  onDocumentClick: (doc: Document) => void
  onDocumentDelete: (id: string) => void
  onDocumentShare: (id: string) => void
  onDocumentUpload: (files: File[]) => void
}

export function DocumentView({
  documents,
  onDocumentClick,
  onDocumentDelete,
  onDocumentShare,
  onDocumentUpload,
}: DocumentViewProps) {
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid")
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false)

  const handleUpload = (files: File[]) => {
    onDocumentUpload(files)
    setUploadDialogOpen(false)
  }

  return (
    <div className="flex h-full flex-col">
      {/* Toolbar */}
      <div className="flex items-center justify-between border-b border-border bg-card/50 px-6 py-4 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-gradient-to-br from-primary/20 to-accent/20 p-2">
            <Sparkles className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-foreground">資料ライブラリ</h2>
            <p className="text-xs text-muted-foreground">{documents.length}件の資料</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="border-border bg-background hover:bg-muted">
            <FolderPlus className="mr-2 h-4 w-4" />
            フォルダ作成
          </Button>

          <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className="gradient-primary glow-primary">
                <Upload className="mr-2 h-4 w-4" />
                アップロード
              </Button>
            </DialogTrigger>
            <DialogContent className="gradient-card border-gradient max-w-2xl">
              <DialogHeader>
                <DialogTitle>ファイルをアップロード</DialogTitle>
                <DialogDescription>チームと共有する資料をアップロードします</DialogDescription>
              </DialogHeader>
              <UploadZone onUpload={handleUpload} />
            </DialogContent>
          </Dialog>

          <div className="ml-2 flex items-center gap-1 rounded-lg border border-border bg-card/50 p-1">
            <Button
              variant={viewMode === "grid" ? "secondary" : "ghost"}
              size="icon"
              className="h-7 w-7"
              onClick={() => setViewMode("grid")}
            >
              <Grid3x3 className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === "list" ? "secondary" : "ghost"}
              size="icon"
              className="h-7 w-7"
              onClick={() => setViewMode("list")}
            >
              <List className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Document Display */}
      <div className="flex-1 overflow-auto bg-background">
        {documents.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <div className="text-center">
              <div className="mb-4 inline-block rounded-2xl bg-gradient-to-br from-primary/20 to-accent/20 p-8">
                <Upload className="h-12 w-12 text-primary" />
              </div>
              <p className="mb-2 text-lg font-medium text-foreground">まだ資料がありません</p>
              <p className="mb-4 text-sm text-muted-foreground">最初の資料をアップロードしましょう</p>
              <Button onClick={() => setUploadDialogOpen(true)} className="gradient-primary glow-primary">
                <Upload className="mr-2 h-4 w-4" />
                アップロード
              </Button>
            </div>
          </div>
        ) : viewMode === "grid" ? (
          <DocumentGrid
            documents={documents}
            onDocumentClick={onDocumentClick}
            onDocumentDelete={onDocumentDelete}
            onDocumentShare={onDocumentShare}
          />
        ) : (
          <DocumentList
            documents={documents}
            onDocumentClick={onDocumentClick}
            onDocumentDelete={onDocumentDelete}
            onDocumentShare={onDocumentShare}
          />
        )}
      </div>
    </div>
  )
}
