import { BaseApp } from '@zeppos/zml/base-app'
import { quicken } from './lib/link'

App(
  BaseApp({
    globalData: {},
    onCreate() {
      try {
        quicken(this.globalData.messaging)
      } catch (e) {
        console.log('collegamento ' + e)
      }
    },
    onDestroy() {}
  })
)
