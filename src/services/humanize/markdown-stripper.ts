/**
 * 剥离 markdown 格式语法，返回纯文本
 * 保留内容本身，只去掉格式标记符号
 */

export function stripMarkdown(text: string): string {
  let result = text

  // 1. 代码块 ```...``` → 保留内容，去掉围栏
  result = result.replace(/```[\w]*\n?([\s\S]*?)```/g, '$1')

  // 2. 行内代码 `code` → 保留内容
  result = result.replace(/`([^`]+)`/g, '$1')

  // 3. 图片 ![alt](url) → alt 文字
  result = result.replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')

  // 4. 链接 [text](url) → text
  result = result.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')

  // 5. 标题标记 # ## ### 等（行首）
  result = result.replace(/^#{1,6}\s+/gm, '')

  // 6. 加粗/斜体：***bold italic*** → text
  result = result.replace(/\*{3}(.+?)\*{3}/g, '$1')
  // **bold** → text
  result = result.replace(/\*{2}(.+?)\*{2}/g, '$1')
  // __bold__ → text
  result = result.replace(/_{2}(.+?)_{2}/g, '$1')
  // *italic* → text
  result = result.replace(/\*(.+?)\*/g, '$1')
  // _italic_ → text（只匹配词间的单下划线，避免破坏蛇形命名）
  result = result.replace(/(?<!\w)_(.+?)_(?!\w)/g, '$1')

  // 7. 删除线 ~~text~~ → text
  result = result.replace(/~~(.+?)~~/g, '$1')

  // 8. 引用标记 > （行首）
  result = result.replace(/^>\s?/gm, '')

  // 9. 无序列表标记 - * + （行首）
  result = result.replace(/^[\s]*[-*+]\s+/gm, '')

  // 10. 有序列表标记 1. 2. 等（行首）
  result = result.replace(/^[\s]*\d+[.．)]\s+/gm, '')

  // 11. 水平线 --- *** ___ → 空
  result = result.replace(/^[-*_]{3,}\s*$/gm, '')

  // 12. HTML 标签
  result = result.replace(/<[^>]+>/g, '')

  // 13. 清理多余空行（连续3个以上换行变2个）
  result = result.replace(/\n{3,}/g, '\n\n')

  // 14. 首尾空白
  result = result.trim()

  return result
}

/**
 * 检测文本是否包含 markdown 语法
 */
export function hasMarkdown(text: string): boolean {
  const patterns = [
    /^#{1,6}\s/m,           // 标题
    /\*\*[^*]+\*\*/,        // 加粗
    /\*[^*]+\*/,            // 斜体
    /^[-*+]\s/m,            // 无序列表
    /^\d+\.\s/m,            // 有序列表
    /```/,                  // 代码块
    /\[.+?\]\(.+?\)/,       // 链接
    /^>\s/m,                // 引用
    /^---+$/m,              // 水平线
    /`[^`]+`/,              // 行内代码
  ]
  return patterns.some(p => p.test(text))
}
