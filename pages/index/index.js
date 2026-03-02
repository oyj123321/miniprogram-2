// index.js
const config = require('../../config.js')

const ALLOWED_EXT = ['.mp4', '.mov', '.avi', '.wmv', '.flv', '.mkv', '.3gp']

function getFileExt(path) {
  const dot = path.lastIndexOf('.')
  return dot !== -1 ? path.substring(dot).toLowerCase() : ''
}

Page({
  data: {
    uploading: false,
    showResult: false,
    totalScore: 0,
    stages: [],
    resultMsg: '',
    error: ''
  },

  onChooseVideo() {
    if (this.data.uploading) return
    const that = this

    wx.chooseMedia({
      count: 1,
      mediaType: ['video'],
      sourceType: ['album', 'camera'],
      maxDuration: 120,
      success(res) {
        const file = res.tempFiles[0]
        const filePath = file.tempFilePath
        const ext = getFileExt(filePath)

        if (ext && !ALLOWED_EXT.includes(ext)) {
          that.setData({ error: '请上传视频文件（支持 mp4/mov/avi 等格式），不支持图片或其他文件' })
          return
        }

        if (file.size > 100 * 1024 * 1024) {
          that.setData({ error: '视频文件过大，请上传 100MB 以内的视频' })
          return
        }

        that.uploadVideo(filePath)
      },
      fail(err) {
        if (err.errMsg && err.errMsg.indexOf('cancel') !== -1) return
        that.setData({ error: '选择视频失败：' + (err.errMsg || '未知错误') })
      }
    })
  },

  uploadVideo(filePath) {
    const that = this
    const url = config.baseUrl + '/api/evaluate/shooting'

    that.setData({ uploading: true, error: '', showResult: false })

    wx.uploadFile({
      url: url,
      filePath: filePath,
      name: 'video',
      success(res) {
        if (res.statusCode !== 200) {
          var msg = '服务器错误（' + res.statusCode + '）'
          try { msg = JSON.parse(res.data).message || msg } catch (e) {}
          that.setData({ uploading: false, error: msg })
          return
        }

        var data
        try {
          data = typeof res.data === 'string' ? JSON.parse(res.data) : res.data
        } catch (e) {
          that.setData({ uploading: false, error: '返回数据解析失败，请检查服务端' })
          return
        }

        if (data && data.success) {
          var stagesForDisplay = (data.stages || []).map(function(s) {
            return {
              name: s.name,
              score: s.score,
              weightText: Math.round(s.weight * 100) + '%'
            }
          })
          that.setData({
            uploading: false,
            showResult: true,
            totalScore: data.totalScore,
            stages: stagesForDisplay,
            resultMsg: data.message || '',
            error: ''
          })
        } else {
          that.setData({
            uploading: false,
            error: (data && data.message) ? data.message : '评分失败，请重试'
          })
        }
      },
      fail(err) {
        var errMsg = (err && err.errMsg) ? err.errMsg : ''
        var tip = '上传失败'
        if (errMsg.indexOf('timeout') !== -1) {
          tip = '上传超时，请检查网络连接'
        } else if (errMsg.indexOf('fail') !== -1) {
          tip = '无法连接服务器，请确认后端已启动（node index.js）'
        }
        that.setData({ uploading: false, error: tip })
      }
    })
  }
})
