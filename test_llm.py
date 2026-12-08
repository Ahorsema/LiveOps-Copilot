import json
import unittest
from llm_analysis import run_analysis, sanitize_input, validate_result
from asr_server import create_server
import urllib.request
import urllib.error
import threading
from unittest.mock import patch
from io import BytesIO

SNAP={"model":"qwen3:4b","mode":"live","records":[{"id":"C1","second":2,"text":"多少钱？ 13812345678"},{"id":"S1","second":0,"text":"这是商品"}]}
FIND={"title":"价格需求","observation":"用户询问","action":"核实价格","metric":"疑问占比","evidence_ids":["C1","S1"]}
RESULT={"summary":"有价格疑问","findings":[FIND,{**FIND,"evidence_ids":["C999"]}],"next_test":"检查后续记录","limitations":"样本有限"}
class FakeOpener:
 def open(self,req,timeout):
  assert req.full_url=="http://127.0.0.1:11434/api/chat"
  body=json.loads(req.data);assert body["model"]=="qwen3:4b"
  assert body["stream"] is False and "format" in body
  assert "13812345678" not in req.data.decode()
  return BytesIO(json.dumps({"message":{"content":json.dumps(RESULT)}}).encode())
class TestLlm(unittest.TestCase):
 def test_prompt_and_evidence(self):
  out=run_analysis(SNAP,opener=FakeOpener())
  self.assertEqual(len(out['findings']),1)
  self.assertEqual(out['findings'][0]['evidence_ids'],['C1','S1'])
 def test_input_validation(self):
  with self.assertRaises(ValueError):sanitize_input({**SNAP,"model":"qwen3:cloud"})
  with self.assertRaises(ValueError):sanitize_input({**SNAP,"records":SNAP['records']+SNAP['records']})
 def test_http(self):
  server=create_server(object(),"token",0)
  t=threading.Thread(target=server.serve_forever,daemon=True);t.start()
  try:
   url=f"http://127.0.0.1:{server.server_port}/analysis"
   def call(token):
    return urllib.request.urlopen(urllib.request.Request(url,data=json.dumps(SNAP).encode(),headers={"Content-Type":"application/json","Authorization":"Bearer "+token}))
   with self.assertRaises(urllib.error.HTTPError) as exc:call("bad")
   self.assertEqual(exc.exception.code,401)
   with patch("llm_analysis.run_analysis",return_value=validate_result(RESULT,SNAP['records'])):
    with call("token") as res:self.assertEqual(len(json.load(res)['analysis']['findings']),1)
  finally:server.shutdown();server.server_close();t.join()

if __name__=="__main__":unittest.main()
