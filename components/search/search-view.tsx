"use client"

import { useState, useEffect } from "react"
import { Search, Calendar, FileText, MessageSquare, Filter, X } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Calendar as CalendarComponent } from "@/components/ui/calendar"
import { useAuth } from "@/hooks/use-auth"
import type { Conversation, Document } from "@/lib/types"

interface SearchResult {
  id: string
  type: "conversation" | "message"
  conversationId: string
  messageId?: string // メッセージ検索の場合のメッセージID
  title: string
  content: string
  timestamp: Date
  documentIds?: string[]
  documentNames?: string[]
  matchedText?: string
}

interface SearchViewProps {
  conversations: Conversation[]
  documents: Document[]
  onResultClick: (result: SearchResult) => void
}

export function SearchView({ conversations, documents, onResultClick }: SearchViewProps) {
  const { token } = useAuth()
  const [searchQuery, setSearchQuery] = useState("")
  const [results, setResults] = useState<SearchResult[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [filters, setFilters] = useState({
    dateFrom: undefined as Date | undefined,
    dateTo: undefined as Date | undefined,
    documentId: "all",
    type: "all" as "all" | "conversation" | "message",
  })

  useEffect(() => {
    if (searchQuery.trim() && token) {
      performSearch()
    } else {
      setResults([])
    }
  }, [searchQuery, filters, token])

  const performSearch = async () => {
    if (!token) {
      return
    }

    setIsSearching(true)

    try {
      // 検索パラメータを構築
      const params = new URLSearchParams({
        q: searchQuery.trim(),
        type: filters.type,
        documentId: filters.documentId,
      })

      if (filters.dateFrom) {
        params.append("dateFrom", filters.dateFrom.toISOString())
      }
      if (filters.dateTo) {
        params.append("dateTo", filters.dateTo.toISOString())
      }

      const response = await fetch(`/api/search?${params.toString()}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      })

      if (!response.ok) {
        throw new Error("Failed to search")
      }

      const data = await response.json()
      const apiResults = (data.results || []).map((result: any) => ({
        ...result,
        timestamp: new Date(result.timestamp),
      }))

      // 資料フィルタ（documentIdが指定されている場合、documentIdsでフィルタ）
      let filteredResults = apiResults
      if (filters.documentId !== "all") {
        filteredResults = apiResults.filter((r: SearchResult) =>
          r.documentIds?.includes(filters.documentId)
        )
      }

      // documentIdsから資料名を取得
      filteredResults = filteredResults.map((r: SearchResult) => {
        const docNames = r.documentIds
          ?.map((docId) => documents.find((d) => d.id === docId)?.name)
          .filter((name): name is string => !!name) || []
        return {
          ...r,
          documentNames: docNames,
        }
      })

      setResults(filteredResults)
    } catch (error) {
      console.error("Search error:", error)
      setResults([])
    } finally {
      setIsSearching(false)
    }
  }

  const clearFilters = () => {
    setFilters({
      dateFrom: undefined,
      dateTo: undefined,
      documentId: "all",
      type: "all",
    })
  }

  const formatDate = (date: Date) => {
    return new Intl.DateTimeFormat("ja-JP", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date)
  }

  const highlightText = (text: string, query: string) => {
    if (!query) return text
    const regex = new RegExp(`(${query})`, "gi")
    const parts = text.split(regex)
    return parts.map((part, i) =>
      regex.test(part) ? (
        <mark key={i} className="bg-yellow-200 text-foreground dark:bg-yellow-900/50">
          {part}
        </mark>
      ) : (
        part
      ),
    )
  }

  const activeFiltersCount =
    (filters.dateFrom ? 1 : 0) +
    (filters.dateTo ? 1 : 0) +
    (filters.documentId !== "all" ? 1 : 0) +
    (filters.type !== "all" ? 1 : 0)

  return (
    <div className="flex h-full flex-col">
      {/* Search Header */}
      <div className="border-b border-border px-6 py-4">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="会話や回答を検索..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="icon" className="relative bg-transparent">
                <Filter className="h-4 w-4" />
                {activeFiltersCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground">
                    {activeFiltersCount}
                  </span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-semibold text-foreground">フィルター</h4>
                  {activeFiltersCount > 0 && (
                    <Button variant="ghost" size="sm" onClick={clearFilters}>
                      <X className="mr-1 h-3 w-3" />
                      クリア
                    </Button>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">種類</label>
                  <Select value={filters.type} onValueChange={(value: any) => setFilters({ ...filters, type: value })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">すべて</SelectItem>
                      <SelectItem value="conversation">会話</SelectItem>
                      <SelectItem value="message">メッセージ</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">資料</label>
                  <Select
                    value={filters.documentId}
                    onValueChange={(value) => setFilters({ ...filters, documentId: value })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">すべての資料</SelectItem>
                      {documents.map((doc) => (
                        <SelectItem key={doc.id} value={doc.id}>
                          {doc.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-foreground">期間</label>
                  <div className="flex gap-2">
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" className="w-full justify-start text-left font-normal bg-transparent">
                          <Calendar className="mr-2 h-4 w-4" />
                          {filters.dateFrom ? formatDate(filters.dateFrom).split(" ")[0] : "開始日"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <CalendarComponent
                          mode="single"
                          selected={filters.dateFrom}
                          onSelect={(date) => setFilters({ ...filters, dateFrom: date })}
                        />
                      </PopoverContent>
                    </Popover>

                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" className="w-full justify-start text-left font-normal bg-transparent">
                          <Calendar className="mr-2 h-4 w-4" />
                          {filters.dateTo ? formatDate(filters.dateTo).split(" ")[0] : "終了日"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <CalendarComponent
                          mode="single"
                          selected={filters.dateTo}
                          onSelect={(date) => setFilters({ ...filters, dateTo: date })}
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
              </div>
            </PopoverContent>
          </Popover>
        </div>

        {activeFiltersCount > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {filters.type !== "all" && (
              <Badge variant="secondary">
                種類: {filters.type === "conversation" ? "会話" : "メッセージ"}
                <button onClick={() => setFilters({ ...filters, type: "all" })} className="ml-1 hover:text-destructive">
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            )}
            {filters.documentId !== "all" && (
              <Badge variant="secondary">
                資料: {documents.find((d) => d.id === filters.documentId)?.name}
                <button
                  onClick={() => setFilters({ ...filters, documentId: "all" })}
                  className="ml-1 hover:text-destructive"
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            )}
            {filters.dateFrom && (
              <Badge variant="secondary">
                開始: {formatDate(filters.dateFrom).split(" ")[0]}
                <button
                  onClick={() => setFilters({ ...filters, dateFrom: undefined })}
                  className="ml-1 hover:text-destructive"
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            )}
            {filters.dateTo && (
              <Badge variant="secondary">
                終了: {formatDate(filters.dateTo).split(" ")[0]}
                <button
                  onClick={() => setFilters({ ...filters, dateTo: undefined })}
                  className="ml-1 hover:text-destructive"
                >
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            )}
          </div>
        )}
      </div>

      {/* Results */}
      <ScrollArea className="flex-1">
        {!searchQuery ? (
          <div className="flex h-full items-center justify-center">
            <div className="text-center">
              <Search className="mx-auto mb-4 h-16 w-16 text-muted-foreground" />
              <h3 className="mb-2 text-lg font-medium text-foreground">会話を検索</h3>
              <p className="text-sm text-muted-foreground">過去の会話や回答を検索できます</p>
            </div>
          </div>
        ) : isSearching ? (
          <div className="flex h-full items-center justify-center">
            <div className="text-center">
              <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
              <p className="text-sm text-muted-foreground">検索中...</p>
            </div>
          </div>
        ) : results.length === 0 ? (
          <div className="flex h-full items-center justify-center">
            <div className="text-center">
              <p className="mb-2 text-lg font-medium text-foreground">結果が見つかりませんでした</p>
              <p className="text-sm text-muted-foreground">別のキーワードで試してください</p>
            </div>
          </div>
        ) : (
          <div className="space-y-2 p-6">
            <p className="mb-4 text-sm text-muted-foreground">{results.length}件の結果</p>
            {results.map((result) => (
              <div
                key={result.id}
                className="cursor-pointer rounded-lg border border-border p-4 transition-all hover:bg-muted/50"
                onClick={() => onResultClick(result)}
              >
                <div className="mb-2 flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    {result.type === "conversation" ? (
                      <MessageSquare className="h-4 w-4 text-primary" />
                    ) : (
                      <FileText className="h-4 w-4 text-accent" />
                    )}
                    <h4 className="font-medium text-foreground">{result.title}</h4>
                  </div>
                  <span className="text-xs text-muted-foreground">{formatDate(result.timestamp)}</span>
                </div>

                <p className="mb-2 text-sm text-muted-foreground">{highlightText(result.content, searchQuery)}</p>

                {result.matchedText && (
                  <p className="mb-2 rounded bg-muted/50 p-2 text-xs text-muted-foreground">
                    マッチ: {highlightText(result.matchedText, searchQuery)}
                  </p>
                )}

                {result.documentNames && result.documentNames.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {result.documentNames.map((name) => (
                      <Badge key={name} variant="outline" className="text-xs">
                        <FileText className="mr-1 h-3 w-3" />
                        {name}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  )
}
