"use client"

import {
  FileText,
  ImageIcon,
  FileSpreadsheet,
  LucidePresentation as FilePresentation,
  MoreVertical,
  Download,
  Share2,
  Trash2,
} from "lucide-react"
import type { Document } from "@/lib/types"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

interface DocumentListProps {
  documents: Document[]
  onDocumentClick: (doc: Document) => void
  onDocumentDelete: (id: string) => void
  onDocumentShare: (id: string) => void
}

const getFileIcon = (type: Document["type"]) => {
  switch (type) {
    case "pdf":
    case "word":
    case "text":
      return FileText
    case "image":
      return ImageIcon
    case "excel":
    case "csv":
      return FileSpreadsheet
    case "powerpoint":
      return FilePresentation
    default:
      return FileText
  }
}

const getFileColor = (type: Document["type"]) => {
  switch (type) {
    case "pdf":
      return "text-red-500"
    case "word":
      return "text-blue-500"
    case "excel":
    case "csv":
      return "text-green-500"
    case "powerpoint":
      return "text-orange-500"
    case "image":
      return "text-purple-500"
    default:
      return "text-muted-foreground"
  }
}

const formatFileSize = (bytes: number) => {
  if (bytes < 1024) return bytes + " B"
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB"
  return (bytes / (1024 * 1024)).toFixed(1) + " MB"
}

const formatDate = (date: Date) => {
  return new Intl.DateTimeFormat("ja-JP", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date)
}

export function DocumentList({ documents, onDocumentClick, onDocumentDelete, onDocumentShare }: DocumentListProps) {
  return (
    <div className="divide-y divide-border">
      {documents.map((doc) => {
        const Icon = getFileIcon(doc.type)
        const colorClass = getFileColor(doc.type)

        return (
          <div
            key={doc.id}
            className="flex cursor-pointer items-center gap-4 px-6 py-4 transition-colors hover:bg-muted/50"
            onClick={() => onDocumentClick(doc)}
          >
            <Icon className={cn("h-8 w-8", colorClass)} />

            <div className="flex-1 overflow-hidden">
              <p className="truncate font-medium text-foreground">{doc.name}</p>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span>{formatFileSize(doc.size)}</span>
                <span>{formatDate(doc.uploadedAt)}</span>
                <span>{doc.department}</span>
              </div>
            </div>

            {doc.tags.length > 0 && (
              <div className="flex gap-1">
                {doc.tags.slice(0, 3).map((tag) => (
                  <span key={tag} className="rounded bg-secondary px-2 py-1 text-xs text-secondary-foreground">
                    {tag}
                  </span>
                ))}
              </div>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                <Button variant="ghost" size="icon">
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={(e) => {
                    e.stopPropagation()
                    onDocumentShare(doc.id)
                  }}
                >
                  <Share2 className="mr-2 h-4 w-4" />
                  共有
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Download className="mr-2 h-4 w-4" />
                  ダウンロード
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive"
                  onClick={(e) => {
                    e.stopPropagation()
                    onDocumentDelete(doc.id)
                  }}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  削除
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )
      })}
    </div>
  )
}
