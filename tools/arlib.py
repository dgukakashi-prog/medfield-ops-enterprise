import json
import os
# The Arabic tables (I18N_AR / I18N_RX) live in the language part of the app script.
P=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','src','js','18-language.js')
def ensure_markers(s):
    if '/*AR-J*/' in s: return s
    a='    const AR_MAP={}'
    assert s.count(a)==1
    return s.replace(a,'    Object.assign(I18N_AR,{"__j":"",/*AR-J*/});I18N_RX.push(/*RX-J*/);\n'+a)
def add_ar(s,pairs,rx=()):
    s=ensure_markers(s)
    ent=''.join(json.dumps(k.lower(),ensure_ascii=False)+':'+json.dumps(v,ensure_ascii=False)+',' for k,v in pairs)
    s=s.replace('/*AR-J*/',ent+'/*AR-J*/',1)
    r=''.join('['+pat+','+json.dumps(v,ensure_ascii=False)+'],' for pat,v in rx)
    return s.replace('/*RX-J*/',r+'/*RX-J*/',1)
