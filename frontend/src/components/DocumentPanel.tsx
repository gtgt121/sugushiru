"use client";

import { useCallback, useState, useEffect } from "react";
import { useDropzone } from "react-dropzone";
import { useDocumentStore } from "@/store/documentStore";
import { useTeamStore } from "@/store/teamStore";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";
import {
  Upload,
  FileText,
  Image,
  File,
  Trash2,
  Download,
  Search,
  User,
  Users,
  Eye,
  X,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { cn, formatFileSize, formatDate } from "@/lib/utils";

const getFileIcon = (fileType: string) => {
  if (fileType.includes("image")) return Image;
  if (fileType.includes("pdf")) return FileText;
  return File;
};

export function DocumentPanel() {
  const { documents, uploading, uploadDocument, deleteDocument, viewType, setViewType, fetchDocuments, loading } =
    useDocumentStore();
  const { selectedTeam } = useTeamStore();
  const [searchQuery, setSearchQuery] = useState("");
  const [previewDocument, setPreviewDocument] = useState<typeof documents[0] | null>(null);
  const [previewSize, setPreviewSize] = useState({ width: 600, height: 400 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [previewPosition, setPreviewPosition] = useState({ x: 100, y: 100 });
  const [isMaximized, setIsMaximized] = useState(false);
  const [resizeDirection, setResizeDirection] = useState<string | null>(null);
  const [resizeStart, setResizeStart] = useState({ x: 0, y: 0, width: 0, height: 0, left: 0, top: 0 });

  const onDrop = useCallback(
    async (acceptedFiles: File[]) => {
      // 個人ビューまたはチームビューでアップロード可能
      if (viewType === "personal") {
        for (const file of acceptedFiles) {
          await uploadDocument(file, undefined, true);
        }
      } else if (viewType === "team" && selectedTeam) {
        for (const file of acceptedFiles) {
          await uploadDocument(file, selectedTeam.id, false);
        }
      }
    },
    [selectedTeam, uploadDocument, viewType]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    disabled: uploading,
  });

  // ビュータイプが変更されたときに資料を再取得
  const handleViewTypeChange = (type: "personal" | "team") => {
    setViewType(type);
    if (type === "personal") {
      fetchDocuments(undefined, true);
    } else if (selectedTeam) {
      fetchDocuments(selectedTeam.id, false);
    }
  };

  // ビュータイプとチーム選択に応じて資料を取得
  useEffect(() => {
    if (viewType === "personal") {
      fetchDocuments(undefined, true);
    } else if (viewType === "team" && selectedTeam) {
      fetchDocuments(selectedTeam.id, false);
    }
  }, [viewType, selectedTeam, fetchDocuments]);

  // リサイズ中はテキスト選択を無効化し、グローバルなマウスイベントを設定
  useEffect(() => {
    if (resizeDirection) {
      document.body.style.userSelect = 'none';
      document.body.style.cursor = 'grabbing';
      
      // リサイズ開始時の値を保存
      const startValues = { ...resizeStart };
      
      const handleMouseMove = (e: MouseEvent) => {
        if (!isMaximized) {
          const deltaX = e.clientX - startValues.x;
          const deltaY = e.clientY - startValues.y;
          
          let newWidth = startValues.width;
          let newHeight = startValues.height;
          let newLeft = startValues.left;
          let newTop = startValues.top;

          // 右端
          if (resizeDirection === 'right') {
            newWidth = Math.max(400, Math.min(1200, startValues.width + deltaX));
          }
          // 左端
          else if (resizeDirection === 'left') {
            newWidth = Math.max(400, Math.min(1200, startValues.width - deltaX));
            newLeft = startValues.left + deltaX;
          }
          // 下端
          else if (resizeDirection === 'bottom') {
            newHeight = Math.max(300, Math.min(800, startValues.height + deltaY));
          }
          // 上端
          else if (resizeDirection === 'top') {
            newHeight = Math.max(300, Math.min(800, startValues.height - deltaY));
            newTop = startValues.top + deltaY;
          }
          // 右下
          else if (resizeDirection === 'bottom-right') {
            newWidth = Math.max(400, Math.min(1200, startValues.width + deltaX));
            newHeight = Math.max(300, Math.min(800, startValues.height + deltaY));
          }
          // 左下
          else if (resizeDirection === 'bottom-left') {
            newWidth = Math.max(400, Math.min(1200, startValues.width - deltaX));
            newHeight = Math.max(300, Math.min(800, startValues.height + deltaY));
            newLeft = startValues.left + deltaX;
          }
          // 右上
          else if (resizeDirection === 'top-right') {
            newWidth = Math.max(400, Math.min(1200, startValues.width + deltaX));
            newHeight = Math.max(300, Math.min(800, startValues.height - deltaY));
            newTop = startValues.top + deltaY;
          }
          // 左上
          else if (resizeDirection === 'top-left') {
            newWidth = Math.max(400, Math.min(1200, startValues.width - deltaX));
            newHeight = Math.max(300, Math.min(800, startValues.height - deltaY));
            newLeft = startValues.left + deltaX;
            newTop = startValues.top + deltaY;
          }

          setPreviewSize({ width: newWidth, height: newHeight });
          setPreviewPosition({ x: newLeft, y: newTop });
        }
      };

      const handleMouseUp = () => {
        setResizeDirection(null);
      };

      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);

      return () => {
        document.body.style.userSelect = '';
        document.body.style.cursor = '';
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [resizeDirection, isMaximized]);

  const filteredDocuments = documents.filter((doc) =>
    doc.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-border bg-background/50 backdrop-blur-sm">
        <h2 className="text-lg font-bold mb-3">資料一覧</h2>

        {/* View Type Toggle */}
        <div className="flex gap-2 p-1 bg-background/50 rounded-lg mb-3">
          <button
            onClick={() => handleViewTypeChange("personal")}
            className={cn(
              "flex items-center gap-2 px-3 py-1.5 rounded-md transition-all text-sm font-medium flex-1",
              viewType === "personal"
                ? "bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-md"
                : "hover:bg-accent"
            )}
          >
            <User className="w-4 h-4" />
            個人
          </button>
          <button
            onClick={() => handleViewTypeChange("team")}
            className={cn(
              "flex items-center gap-2 px-3 py-1.5 rounded-md transition-all text-sm font-medium flex-1",
              viewType === "team"
                ? "bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-md"
                : "hover:bg-accent"
            )}
          >
            <Users className="w-4 h-4" />
            チーム
          </button>
        </div>

        {viewType === "team" && !selectedTeam ? (
          <div className="text-center py-4">
            <p className="text-sm text-muted-foreground">
              チームを選択してください
            </p>
          </div>
        ) : (
          <>
            <div className="relative mb-3">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="資料を検索..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9"
              />
            </div>

            {/* Upload Area - Compact */}
            {(viewType === "personal" || (viewType === "team" && selectedTeam)) && (
              <div
                {...getRootProps()}
                className={cn(
                  "border-2 border-dashed rounded-lg p-4 text-center cursor-pointer transition-colors",
                  isDragActive
                    ? "border-primary bg-primary/5"
                    : "border-border hover:border-primary/50 hover:bg-accent/50",
                  uploading && "opacity-50 cursor-not-allowed"
                )}
              >
                <input {...getInputProps()} />
                <Upload className="w-8 h-8 mx-auto mb-2 text-muted-foreground" />
                {uploading ? (
                  <p className="text-sm font-medium">アップロード中...</p>
                ) : isDragActive ? (
                  <p className="text-sm font-medium">ここにドロップ</p>
                ) : (
                  <>
                    <p className="text-sm font-medium mb-1">
                      ファイルをドラッグ&ドロップ
                    </p>
                    <p className="text-xs text-muted-foreground">
                      またはクリックして選択
                    </p>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Document List */}
      <div className="flex-1 overflow-y-auto p-3">
        {viewType === "team" && !selectedTeam ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500/10 to-purple-600/10 flex items-center justify-center mb-3">
              <FileText className="w-8 h-8 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium">チームを選択してください</p>
            <p className="text-xs text-muted-foreground mt-1">
              左側のパネルからチームを選択すると資料が表示されます
            </p>
          </div>
        ) : loading ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500/10 to-purple-600/10 flex items-center justify-center mb-3">
              <FileText className="w-8 h-8 text-muted-foreground animate-pulse" />
            </div>
            <p className="text-sm font-medium">読み込み中...</p>
          </div>
        ) : filteredDocuments.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center p-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500/10 to-purple-600/10 flex items-center justify-center mb-3">
              <FileText className="w-8 h-8 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium">資料がありません</p>
            <p className="text-xs text-muted-foreground mt-1">
              ファイルをアップロードしてください
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {filteredDocuments.map((doc) => {
              const Icon = getFileIcon(doc.fileType);
              return (
                <div
                  key={doc.id}
                  className="border border-border rounded-lg p-3 hover:shadow-md transition-shadow bg-card"
                >
                  <div className="flex items-start gap-3 mb-2">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500/10 to-purple-600/10 flex items-center justify-center flex-shrink-0">
                      <Icon className="w-5 h-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="text-sm font-medium truncate">{doc.name}</h3>
                      <p className="text-xs text-muted-foreground">
                        {formatFileSize(doc.fileSize)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(doc.uploadedAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="flex-1 h-8 text-xs"
                      onClick={() => {
                        const link = document.createElement('a');
                        link.href = doc.url;
                        link.download = doc.name;
                        link.target = '_blank';
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                      }}
                    >
                      <Download className="w-3 h-3 mr-1" />
                      DL
                    </Button>
                    {doc.fileType.startsWith('image/') && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="flex-1 h-8 text-xs"
                        onClick={() => setPreviewDocument(doc)}
                      >
                        <Eye className="w-3 h-3 mr-1" />
                        プレビュー
                      </Button>
                    )}
                    <Button
                      variant="destructive"
                      size="sm"
                      className="h-8 px-2"
                      onClick={async () => {
                        if (confirm(`「${doc.name}」を削除しますか？`)) {
                          try {
                            await deleteDocument(doc.id);
                          } catch (error) {
                            alert(error instanceof Error ? error.message : "削除に失敗しました");
                          }
                        }
                      }}
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Preview Modal */}
      {previewDocument && (
        <div
          className="fixed inset-0 z-[9999] pointer-events-none"
        >
          {/* Preview Window */}
          <div
            className={cn(
              "absolute bg-background border border-border rounded-lg shadow-2xl flex flex-col pointer-events-auto select-none",
              isMaximized ? "inset-4" : ""
            )}
            style={
              isMaximized
                ? {}
                : {
                    width: `${previewSize.width}px`,
                    height: `${previewSize.height}px`,
                    left: `${previewPosition.x}px`,
                    top: `${previewPosition.y}px`,
                  }
            }
            onMouseDown={(e) => {
              const target = e.target as HTMLElement;
              if (target.classList.contains('resize-handle')) {
                return; // リサイズハンドルの処理は別途
              }
              if (target === e.currentTarget || target.closest('.preview-header')) {
                setIsDragging(true);
                setDragStart({
                  x: e.clientX - previewPosition.x,
                  y: e.clientY - previewPosition.y,
                });
              }
            }}
            onMouseMove={(e) => {
              if (isDragging && !isMaximized) {
                setPreviewPosition({
                  x: e.clientX - dragStart.x,
                  y: e.clientY - dragStart.y,
                });
              }
            }}
            onMouseUp={() => {
              setIsDragging(false);
            }}
            onMouseLeave={() => {
              if (!resizeDirection) {
                setIsDragging(false);
              }
            }}
          >
            {/* Header */}
            <div className="preview-header flex items-center justify-between p-3 border-b border-border bg-background/50 backdrop-blur-sm cursor-move">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <FileText className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                <span className="text-sm font-medium truncate">{previewDocument.name}</span>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0"
                  onClick={() => setIsMaximized(!isMaximized)}
                >
                  {isMaximized ? (
                    <Minimize2 className="w-4 h-4" />
                  ) : (
                    <Maximize2 className="w-4 h-4" />
                  )}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0"
                  onClick={() => setPreviewDocument(null)}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Image Preview */}
            <div className="flex-1 overflow-auto p-4 bg-muted/20">
              <img
                src={previewDocument.url}
                alt={previewDocument.name}
                className="max-w-full max-h-full mx-auto object-contain"
                style={{
                  maxHeight: isMaximized ? 'calc(100vh - 120px)' : `${previewSize.height - 80}px`,
                }}
              />
            </div>

            {/* Resize Handles */}
            {!isMaximized && (
              <>
                {/* Top edge */}
                <div
                  className="resize-handle absolute top-0 left-0 right-0 h-2 cursor-ns-resize hover:bg-primary/20 select-none"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setResizeDirection('top');
                    setResizeStart({
                      x: e.clientX,
                      y: e.clientY,
                      width: previewSize.width,
                      height: previewSize.height,
                      left: previewPosition.x,
                      top: previewPosition.y,
                    });
                  }}
                />
                {/* Right edge */}
                <div
                  className="resize-handle absolute top-0 right-0 bottom-0 w-2 cursor-ew-resize hover:bg-primary/20 select-none"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setResizeDirection('right');
                    setResizeStart({
                      x: e.clientX,
                      y: e.clientY,
                      width: previewSize.width,
                      height: previewSize.height,
                      left: previewPosition.x,
                      top: previewPosition.y,
                    });
                  }}
                />
                {/* Bottom edge */}
                <div
                  className="resize-handle absolute bottom-0 left-0 right-0 h-2 cursor-ns-resize hover:bg-primary/20 select-none"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setResizeDirection('bottom');
                    setResizeStart({
                      x: e.clientX,
                      y: e.clientY,
                      width: previewSize.width,
                      height: previewSize.height,
                      left: previewPosition.x,
                      top: previewPosition.y,
                    });
                  }}
                />
                {/* Left edge */}
                <div
                  className="resize-handle absolute top-0 left-0 bottom-0 w-2 cursor-ew-resize hover:bg-primary/20 select-none"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setResizeDirection('left');
                    setResizeStart({
                      x: e.clientX,
                      y: e.clientY,
                      width: previewSize.width,
                      height: previewSize.height,
                      left: previewPosition.x,
                      top: previewPosition.y,
                    });
                  }}
                />
                {/* Corners */}
                <div
                  className="resize-handle absolute top-0 left-0 w-4 h-4 cursor-nwse-resize select-none"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setResizeDirection('top-left');
                    setResizeStart({
                      x: e.clientX,
                      y: e.clientY,
                      width: previewSize.width,
                      height: previewSize.height,
                      left: previewPosition.x,
                      top: previewPosition.y,
                    });
                  }}
                />
                <div
                  className="resize-handle absolute top-0 right-0 w-4 h-4 cursor-nesw-resize select-none"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setResizeDirection('top-right');
                    setResizeStart({
                      x: e.clientX,
                      y: e.clientY,
                      width: previewSize.width,
                      height: previewSize.height,
                      left: previewPosition.x,
                      top: previewPosition.y,
                    });
                  }}
                />
                <div
                  className="resize-handle absolute bottom-0 left-0 w-4 h-4 cursor-nesw-resize select-none"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setResizeDirection('bottom-left');
                    setResizeStart({
                      x: e.clientX,
                      y: e.clientY,
                      width: previewSize.width,
                      height: previewSize.height,
                      left: previewPosition.x,
                      top: previewPosition.y,
                    });
                  }}
                />
                <div
                  className="resize-handle absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize bg-border hover:bg-primary/50 transition-colors select-none"
                  style={{
                    clipPath: 'polygon(100% 0, 0 100%, 100% 100%)',
                  }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setResizeDirection('bottom-right');
                    setResizeStart({
                      x: e.clientX,
                      y: e.clientY,
                      width: previewSize.width,
                      height: previewSize.height,
                      left: previewPosition.x,
                      top: previewPosition.y,
                    });
                  }}
                />
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

