# OC 档案馆 · 本机使用

运行 start-local.cmd 后打开 [档案馆](http://127.0.0.1:4173/oc-archive.html)。右上角的加号可以直接新建人物、世界观或故事。点击星球聚焦，再点击中心或右侧封面进入详情。详情地址带有档案标识，适合同一台电脑上重新打开。示例只读。

## 保存与归档

单份档案可在详情页归档和恢复。归档后仍能搜索、阅读和查看关联。全馆版本和 JSON、Markdown 导出位于左下角档案工具。导入 JSON 或追加版本会复制其中的档案，分配新标识并重建副本间关联。旧历史与快照不会再次导入。单张本机参考图限 2 MB，单次导入请求限 12 MB。大档案可在停服后直接备份整个数据目录。

数据在 .sites-runtime/oc-archive/，不进入 Git。首次打开旧库时会保存 archive-v1.original.json，并在内存中合并旧分组，下次写入使用新版格式。首组原有标识保留，其他分组重建档案标识和内部关联。旧的归档状态转为单份档案的状态。只有一个旧分组时保留原密钥和兼容地址，多个分组合并时旧密钥失效，避免自动扩大权限。

## AI 编辑与编排

资料库接口为 GET 与 PATCH /api/oc/library。复制 AI 编辑接入说明交给能访问本机的会话。密钥可读取全馆并编辑未归档档案，也可调用归档、恢复操作。请只交给可信的会话。再次生成会撤销旧密钥。仅访问本机网页不能让远程对话执行编辑。

使用 Authorization: Bearer <密钥>。先读取 GET /api/oc/guide 中的 editorial 和 operations，再读取全馆，响应的 project 字段为兼容旧调用保留，代表唯一资料库。提交 expectedRevision、唯一 requestId、source 与 operations。409 时重新读取，核对后再提交。归档和恢复必须由作者明确指定，分别使用 archive、restore 并传 entityId。

理解作者反复在意的细节和人物的处境。自拟标题，将零散片段连成短文，允许矛盾与留白。确认原话只放在依据中。独立解读标为讨论中，不能替作者决定动机、关系或结局。新档案没有预设字段。entity.add 指定 character、story 或 world。field.add 可同时提交 label、value、status、evidence、source。field.set 可重命名和按从零开始的 position 排序。AI 写入已确定条目时必须提供确认依据和讨论来源。
