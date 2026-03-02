/**
 * 篮球教学智能测评 - 后端入口
 * 第一步：接收投篮视频上传，返回模拟评分（后续接入姿态识别与真实评分）
 */
const express = require('express')
const cors = require('cors')
const multer = require('multer')
const path = require('path')
const fs = require('fs')

const app = express()
const PORT = 3000

// 上传目录
const UPLOAD_DIR = path.join(__dirname, 'uploads')
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true })
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.mp4'
    cb(null, `shooting_${Date.now()}${ext}`)
  }
})
const ALLOWED_VIDEO_MIME = [
  'video/mp4', 'video/quicktime', 'video/x-msvideo',
  'video/x-ms-wmv', 'video/x-flv', 'video/x-matroska',
  'video/3gpp', 'application/octet-stream'
]

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase()
    const videoExts = ['.mp4', '.mov', '.avi', '.wmv', '.flv', '.mkv', '.3gp']
    if (videoExts.includes(ext) || ALLOWED_VIDEO_MIME.includes(file.mimetype)) {
      cb(null, true)
    } else {
      cb(new Error('不支持的文件格式，请上传视频文件（mp4/mov/avi 等）'))
    }
  }
})

app.use(cors())
app.use(express.json())

/**
 * 投篮动作阶段与权重（表5.1）
 * 准备20%、起跳25%、出手30%、跟进25%
 */
function getMockShootingScore() {
  const stages = [
    { name: '准备', weight: 0.2, score: 85, metrics: ['脚间距稳定性', '髋-膝角一致性'] },
    { name: '起跳', weight: 0.25, score: 88, metrics: ['起跳高度', '起跳瞬时速度'] },
    { name: '出手', weight: 0.3, score: 82, metrics: ['肘角误差', '出手节奏一致性'] },
    { name: '跟进', weight: 0.25, score: 86, metrics: ['手臂延展率', '左右肘角对称性', '双脚踩地对称性'] }
  ]
  const totalScore = stages.reduce((sum, s) => sum + s.score * s.weight, 0)
  return {
    success: true,
    type: 'shooting',
    stages,
    totalScore: Math.round(totalScore * 10) / 10,
    message: '评分完成（当前为模拟数据，后续接入姿态识别）'
  }
}

// 投篮测评：上传视频并返回评分
app.post('/api/evaluate/shooting', (req, res) => {
  upload.single('video')(req, res, (err) => {
    if (err) {
      const msg = err.message || '上传失败'
      console.log('[上传拒绝]', msg)
      return res.status(400).json({ success: false, message: msg })
    }
    if (!req.file) {
      return res.status(400).json({ success: false, message: '请上传视频文件' })
    }
    console.log('[上传成功]', req.file.filename, (req.file.size / 1024 / 1024).toFixed(1) + 'MB')
    const result = getMockShootingScore()
    result.videoPath = req.file.filename
    res.json(result)
  })
})

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({ ok: true, message: 'basketball-eval-server' })
})

app.listen(PORT, () => {
  console.log(`篮球测评服务已启动: http://localhost:${PORT}`)
  console.log(`投篮测评接口: POST http://localhost:${PORT}/api/evaluate/shooting`)
})
