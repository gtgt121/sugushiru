"use client"

import { useState } from "react"
import {
  FileText,
  ImageIcon,
  FileSpreadsheet,
  LucidePresentation as FilePresentation,
  MoreVertical,
  Download,
  Share2,
  Trash2,
  Star,
} from "lucide-react"
import type { Document } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

interface DocumentGridProps {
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

export function DocumentGrid({ documents, onDocumentClick, onDocumentDelete, onDocumentShare }: DocumentGridProps) {
  const [starred, setStarred] = useState<Set<string>>(new Set())

  const toggleStar = (id: string) => {
    setStarred((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  return (
    <div className="grid grid-cols-2 gap-4 p-6 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {documents.map((doc) => {
        const Icon = getFileIcon(doc.type)
        const colorClass = getFileColor(doc.type)

        return (
          <Card
            key={doc.id}
            className="group relative flex cursor-pointer flex-col overflow-hidden transition-all hover:shadow-md"
            onClick={() => onDocumentClick(doc)}
          >
            <div className="flex aspect-square items-center justify-center bg-muted/50">
              {doc.thumbnailUrl ? (
                <img
                  src={doc.thumbnailUrl || "/placeholder.svg"}
                  alt={doc.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Icon className={cn("h-16 w-16", colorClass)} />
              )}
            </div>

            <div className="flex flex-col gap-1 p-3">
              <div className="flex items-start justify-between gap-2">
                <p className="line-clamp-2 text-sm font-medium text-foreground">{doc.name}</p>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 opacity-0 transition-opacity group-hover:opacity-100"
                    >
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

              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground">{formatFileSize(doc.size)}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={(e) => {
                    e.stopPropagation()
                    toggleStar(doc.id)
                  }}
                >
                  <Star
                    className={cn(
                      "h-4 w-4",
                      starred.has(doc.id) ? "fill-yellow-500 text-yellow-500" : "text-muted-foreground",
                    )}
                  />
                </Button>
              </div>

              {doc.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {doc.tags.slice(0, 2).map((tag) => (
                    <span key={tag} className="rounded bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">
                      {tag}
                    </span>
                  ))}
                  {doc.tags.length > 2 && <span className="text-xs text-muted-foreground">+{doc.tags.length - 2}</span>}
                </div>
              )}
            </div>
          </Card>
        )
      })}
    </div>
  )
}
