package com.pichtic.ndotamp

import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import org.apache.commons.net.ftp.FTP
import org.apache.commons.net.ftp.FTPReply
import org.apache.commons.net.ftp.FTPSClient
import org.apache.commons.net.util.TrustManagerUtils
import java.io.File
import java.io.FileOutputStream

/**
 * Stateless FTPES bridge: every call opens its own connection, does its work,
 * and closes it. The web layer owns all local-storage concerns; this plugin
 * only talks to the remote FTP server.
 */
@CapacitorPlugin(name = "Ftp")
class FtpPlugin : Plugin() {

    /**
     * Opens an explicit-TLS (FTPES) connection configured for a Freebox reached
     * by its public IP: the certificate can never match the IP, so trust is
     * accepted blindly (own server, own network), and remote verification is
     * disabled to tolerate the NAT in passive mode.
     */
    private fun openClient(call: PluginCall): FTPSClient {
        val host = call.getString("host") ?: throw IllegalArgumentException("Hôte manquant")
        val port = call.getInt("port") ?: 21
        val user = call.getString("user") ?: throw IllegalArgumentException("Utilisateur manquant")
        val password = call.getString("password") ?: ""

        val ftp = FTPSClient(false) // false = explicit TLS (FTPES)
        ftp.controlEncoding = "UTF-8" // the Freebox sends file names as UTF-8
        ftp.setTrustManager(TrustManagerUtils.getAcceptAllTrustManager())
        ftp.connectTimeout = 15000
        ftp.connect(host, port)
        if (!FTPReply.isPositiveCompletion(ftp.replyCode)) {
            ftp.disconnect()
            throw IllegalStateException("Connexion refusée (code ${ftp.replyCode})")
        }
        if (!ftp.login(user, password)) {
            ftp.disconnect()
            throw IllegalStateException("Identifiants refusés")
        }
        ftp.execPBSZ(0)
        // Data channel left unencrypted (PROT C): the Freebox requires the data
        // connection to reuse the control TLS session (require_ssl_reuse), which
        // Commons Net cannot do on Android (Conscrypt). Credentials stay protected
        // on the encrypted control channel; only file bytes travel in clear.
        ftp.execPROT("C")
        ftp.isRemoteVerificationEnabled = false
        ftp.enterLocalPassiveMode()
        ftp.setFileType(FTP.BINARY_FILE_TYPE)
        return ftp
    }

    private fun closeQuietly(ftp: FTPSClient?) {
        if (ftp == null) return
        try {
            if (ftp.isConnected) {
                ftp.logout()
                ftp.disconnect()
            }
        } catch (_: Exception) {
        }
    }

    /** Runs [work] on a fresh FTPES connection off the main thread, resolving the
     *  call with its result and always closing the connection. */
    private fun runFtp(call: PluginCall, work: (FTPSClient) -> JSObject) {
        Thread {
            var ftp: FTPSClient? = null
            try {
                ftp = openClient(call)
                call.resolve(work(ftp))
            } catch (e: Exception) {
                call.reject(e.message ?: "Erreur FTP", e)
            } finally {
                closeQuietly(ftp)
            }
        }.start()
    }

    @PluginMethod
    fun probe(call: PluginCall) {
        runFtp(call) { JSObject().put("ok", true) }
    }

    @PluginMethod
    fun list(call: PluginCall) {
        val path = call.getString("path") ?: "/"
        runFtp(call) { ftp ->
            val entries = JSArray()
            for (f in ftp.listFiles(path)) {
                entries.put(
                    JSObject()
                        .put("name", f.name)
                        .put("isDirectory", f.isDirectory)
                        .put("size", f.size)
                )
            }
            JSObject().put("entries", entries)
        }
    }

    @PluginMethod
    fun download(call: PluginCall) {
        val remotePath = call.getString("remotePath")
            ?: run { call.reject("remotePath manquant"); return }
        val localName = call.getString("localName")
            ?: run { call.reject("localName manquant"); return }
        runFtp(call) { ftp ->
            val outFile = File(context.filesDir, localName)
            try {
                FileOutputStream(outFile).use { out ->
                    if (!ftp.retrieveFile(remotePath, out)) {
                        throw IllegalStateException("Téléchargement échoué (code ${ftp.replyCode})")
                    }
                }
            } catch (e: Exception) {
                outFile.delete() // don't leave a partial/empty file in the cache
                throw e
            }
            JSObject().put("localPath", outFile.absolutePath)
        }
    }
}
