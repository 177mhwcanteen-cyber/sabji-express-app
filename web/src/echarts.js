// 📊 Apache ECharts — सिर्फ़ ज़रूरी हिस्से (गल्ला पहरा-चार्ट, se-gtk.js) → lib/echarts.min.js (scripts/build.mjs)
import * as echarts from "echarts/core";
import { BarChart, LineChart, ScatterChart } from "echarts/charts";
import { GridComponent, TooltipComponent, LegendComponent, MarkLineComponent, AriaComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
echarts.use([BarChart, LineChart, ScatterChart, GridComponent, TooltipComponent, LegendComponent, MarkLineComponent, AriaComponent, CanvasRenderer]);
window.echarts = echarts;
