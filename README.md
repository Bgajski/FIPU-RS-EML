<h1><img src="docs/images/fipu_logo.png" width="140" alt="" align="absmiddle"> FIPU-RS-EML</h1>

## 🧾 Overview

FIPU-RS-EML is a distributed systems project that explores how to find mathematical expressions using a single operator, $E(a,b)=\exp(a)-\ln(b)$, the constant $1$, and the variable $x$. For example, the expression $E(x,1)$ represents $e^x$ because $\ln(1)=0$.

In the proposed system, a user enters a target function and a search interval through a web interface. A coordinator generates candidate expressions and divides them into batches. Workers evaluate the batches in parallel, and the coordinator collects the expressions that match the target within a given tolerance at the sampled points.

## Documentation

[Project description in English (PDF)](docs/FIPU-EML-ENG.pdf) · [Opis projekta na hrvatskom (PDF)](docs/FIPU-EML-CRO.pdf)
