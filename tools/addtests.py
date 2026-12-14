import sys
import os
p=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','tests','phasej.test.js');t=open(p).read()
add=open(sys.argv[1]).read()
assert t.count(' // @@TESTS@@')==1
open(p,'w').write(t.replace(' // @@TESTS@@',add.rstrip('\n')+'\n // @@TESTS@@'))
